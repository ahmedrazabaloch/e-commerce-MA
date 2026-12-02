import { stat } from "node:fs/promises";
import { NextResponse } from "next/server";
import type { PrismaClient } from "@/generated/prisma/client";
import { createCancelSafeFileStream } from "@/lib/http/file-stream";
import { ReelDomainError } from "@/modules/storefront/reels/errors";
import { resolveHomepageReelFile } from "@/modules/storefront/reels/reel-service";

function parseByteRange(
  rangeHeader: string | null,
  size: number,
): { start: number; end: number } | null {
  if (!rangeHeader || !rangeHeader.startsWith("bytes=")) {
    return null;
  }
  const spec = rangeHeader.slice("bytes=".length).split(",")[0]?.trim();
  if (!spec) return null;
  const [startRaw, endRaw] = spec.split("-", 2);
  let start = startRaw ? Number.parseInt(startRaw, 10) : NaN;
  let end = endRaw ? Number.parseInt(endRaw, 10) : NaN;

  if (Number.isNaN(start) && !Number.isNaN(end)) {
    // suffix range: last N bytes
    start = Math.max(size - end, 0);
    end = size - 1;
  } else if (!Number.isNaN(start) && Number.isNaN(end)) {
    end = size - 1;
  }

  if (
    Number.isNaN(start) ||
    Number.isNaN(end) ||
    start < 0 ||
    end < start ||
    start >= size
  ) {
    return null;
  }

  return { start, end: Math.min(end, size - 1) };
}

/**
 * Serves a reel MP4 with optional HTTP Range support for seeking.
 */
export async function serveHomepageReelResponse(
  prisma: PrismaClient,
  input: {
    reelId: string;
    allowPrivate: boolean;
    cacheControl: string;
    rangeHeader?: string | null;
  },
): Promise<NextResponse> {
  const resolved = await resolveHomepageReelFile(prisma, {
    reelId: input.reelId,
    allowPrivate: input.allowPrivate,
  });

  let info;
  try {
    info = await stat(resolved.absolutePath);
    if (!info.isFile()) {
      throw new ReelDomainError("NOT_FOUND", "Reel not found.");
    }
  } catch {
    throw new ReelDomainError("NOT_FOUND", "Reel not found.");
  }

  const size = info.size;
  const range = parseByteRange(input.rangeHeader ?? null, size);
  const headers: Record<string, string> = {
    "Content-Type": resolved.contentType,
    "Cache-Control": input.cacheControl,
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };

  if (range) {
    const { start, end } = range;
    const chunkSize = end - start + 1;
    const webStream = createCancelSafeFileStream(resolved.absolutePath, {
      start,
      end,
    });
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    headers["Content-Length"] = String(chunkSize);
    return new NextResponse(webStream, {
      status: 206,
      headers,
    });
  }

  const webStream = createCancelSafeFileStream(resolved.absolutePath);
  headers["Content-Length"] = String(size);
  return new NextResponse(webStream, {
    status: 200,
    headers,
  });
}
