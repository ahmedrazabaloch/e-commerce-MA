import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import type { PrismaClient } from "@/generated/prisma/client";
import type {
  HeroImageSlot,
  HeroImageVariant,
} from "@/modules/storefront/hero/constants";
import { HeroDomainError } from "@/modules/storefront/hero/errors";
import { resolveHeroImageFile } from "@/modules/storefront/hero/slide-service";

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

  try {
    const info = await stat(resolved.absolutePath);
    if (!info.isFile()) {
      throw new HeroDomainError("NOT_FOUND", "Hero image not found.");
    }
  } catch {
    throw new HeroDomainError("NOT_FOUND", "Hero image not found.");
  }

  const nodeStream = createReadStream(resolved.absolutePath);
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": resolved.contentType,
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
