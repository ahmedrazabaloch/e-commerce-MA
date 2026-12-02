import { readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import sharp from "sharp";
import type { PrismaClient } from "@/generated/prisma/client";
import { createCancelSafeFileStream } from "@/lib/http/file-stream";
import {
  HERO_IMAGE_MAX_PIXELS,
  type HeroImageSlot,
  type HeroImageVariant,
} from "@/modules/storefront/hero/constants";
import { HeroDomainError } from "@/modules/storefront/hero/errors";
import {
  encodeResponsiveHeroVariant,
  HERO_SLOT_MAX_WIDTH,
} from "@/modules/storefront/hero/process";
import { resolveHeroImageFile } from "@/modules/storefront/hero/slide-service";

/** Skip sharp inspection/re-encode for variants already compact (< 250 KiB). */
const HERO_VARIANT_OPTIMIZE_THRESHOLD_BYTES = 250 * 1024;
const inFlightHeroVariantOptimization = new Map<string, Promise<void>>();

async function resolveResponsiveHeroFile(
  absolutePath: string,
  slot: HeroImageSlot,
  variant: HeroImageVariant,
  sourceSize: number,
  sourceMtimeMs: number,
): Promise<{ filePath: string; contentLength: number }> {
  if (
    variant === "original" ||
    sourceSize <= HERO_VARIANT_OPTIMIZE_THRESHOLD_BYTES
  ) {
    return { filePath: absolutePath, contentLength: sourceSize };
  }

  const maxWidth = HERO_SLOT_MAX_WIDTH[slot];
  const cachedPath = `${absolutePath}.w${maxWidth}.${variant}`;

  try {
    const cachedStat = await stat(cachedPath);
    if (cachedStat.isFile() && cachedStat.mtimeMs >= sourceMtimeMs) {
      return { filePath: cachedPath, contentLength: cachedStat.size };
    }
  } catch {
    // Cached derivative does not exist yet.
  }

  let pending = inFlightHeroVariantOptimization.get(cachedPath);
  if (!pending) {
    pending = (async () => {
      // Read via Buffer so sharp/libvips never retains an open Windows file lock on MEDIA_ROOT.
      const sourceBytes = await readFile(absolutePath);
      const metadata = await sharp(sourceBytes, {
        limitInputPixels: HERO_IMAGE_MAX_PIXELS,
        sequentialRead: true,
      }).metadata();

      if ((metadata.width ?? 0) <= maxWidth) {
        return;
      }

      const optimized = await encodeResponsiveHeroVariant(
        sourceBytes,
        slot,
        variant,
      );
      const tmpPath = path.join(
        path.dirname(cachedPath),
        `.${path.basename(cachedPath)}.${process.pid}.${Date.now()}.tmp`,
      );
      await writeFile(tmpPath, optimized);
      await rename(tmpPath, cachedPath);
    })().finally(() => {
      inFlightHeroVariantOptimization.delete(cachedPath);
    });
    inFlightHeroVariantOptimization.set(cachedPath, pending);
  }

  try {
    await pending;
    const cachedStat = await stat(cachedPath);
    if (cachedStat.isFile() && cachedStat.mtimeMs >= sourceMtimeMs) {
      return { filePath: cachedPath, contentLength: cachedStat.size };
    }
  } catch {
    // Fall back safely to existing stored variant if optimization cannot write.
  }

  return { filePath: absolutePath, contentLength: sourceSize };
}

export async function serveHeroImageResponse(
  prisma: PrismaClient,
  input: {
    slideId: string;
    slot: HeroImageSlot;
    variant: HeroImageVariant;
    allowPrivate: boolean;
    cacheControl: string;
  },
): Promise<NextResponse> {
  const resolved = await resolveHeroImageFile(prisma, {
    slideId: input.slideId,
    slot: input.slot,
    variant: input.variant,
    allowPrivate: input.allowPrivate,
  });

  let info;
  try {
    info = await stat(resolved.absolutePath);
    if (!info.isFile()) {
      throw new HeroDomainError("NOT_FOUND", "Hero image not found.");
    }
  } catch {
    throw new HeroDomainError("NOT_FOUND", "Hero image not found.");
  }

  const target = await resolveResponsiveHeroFile(
    resolved.absolutePath,
    input.slot,
    input.variant,
    info.size,
    info.mtimeMs,
  );

  const webStream = createCancelSafeFileStream(target.filePath);

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": resolved.contentType,
      "Content-Length": String(target.contentLength),
      "Cache-Control": input.cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export function parseHeroImageVariant(raw: string): HeroImageVariant | null {
  if (raw === "original" || raw === "webp" || raw === "avif") {
    return raw;
  }
  return null;
}

export function parseHeroImageSlot(raw: string): HeroImageSlot | null {
  if (raw === "desktop" || raw === "mobile") {
    return raw;
  }
  return null;
}
