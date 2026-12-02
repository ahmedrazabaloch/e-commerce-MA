import { stat } from "node:fs/promises";
import { NextResponse } from "next/server";
import type { PrismaClient } from "@/generated/prisma/client";
import { createCancelSafeFileStream } from "@/lib/http/file-stream";
import type { HomepageContentImageVariant } from "@/modules/storefront/homepage-content/constants";
import { resolveHomepageContentImageFile } from "@/modules/storefront/homepage-content/content-service";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";

export function parseHomepageContentImageVariant(
  raw: string,
): HomepageContentImageVariant | null {
  if (raw === "original" || raw === "webp" || raw === "avif") {
    return raw;
  }
  return null;
}

export async function serveHomepageContentImageResponse(
  prisma: PrismaClient,
  input: {
    itemId: string;
    variant: HomepageContentImageVariant;
    allowPrivate: boolean;
    cacheControl: string;
  },
): Promise<NextResponse> {
  const resolved = await resolveHomepageContentImageFile(prisma, {
    itemId: input.itemId,
    variant: input.variant,
    allowPrivate: input.allowPrivate,
  });

  let info;
  try {
    info = await stat(resolved.absolutePath);
    if (!info.isFile()) {
      throw new HomepageContentDomainError(
        "NOT_FOUND",
        "Homepage content image not found.",
      );
    }
  } catch {
    throw new HomepageContentDomainError(
      "NOT_FOUND",
      "Homepage content image not found.",
    );
  }

  const webStream = createCancelSafeFileStream(resolved.absolutePath);

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": resolved.contentType,
      "Content-Length": String(info.size),
      "Cache-Control": input.cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
