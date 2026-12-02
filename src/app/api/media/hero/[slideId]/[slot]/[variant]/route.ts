import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db";
import { HeroDomainError } from "@/modules/storefront/hero/errors";
import {
  parseHeroImageSlot,
  parseHeroImageVariant,
  serveHeroImageResponse,
} from "@/modules/storefront/hero/serve";

type RouteContext = {
  params: Promise<{
    slideId: string;
    slot: string;
    variant: string;
  }>;
};

/**
 * Public hero variants (webp/avif) for PUBLISHED + enabled slides only.
 * Originals are never served on this route.
 */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const {
      slideId,
      slot: rawSlot,
      variant: rawVariant,
    } = await context.params;
    const slot = parseHeroImageSlot(rawSlot);
    const variant = parseHeroImageVariant(rawVariant);
    if (!slot || !variant || variant === "original") {
      return NextResponse.json(
        { error: "Not found." },
        { status: 404, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const prisma = getPrismaClient();
    return await serveHeroImageResponse(prisma, {
      slideId,
      slot,
      variant,
      allowPrivate: false,
      cacheControl: "public, max-age=60, stale-while-revalidate=30",
    });
  } catch (error: unknown) {
    if (error instanceof HeroDomainError && error.code === "NOT_FOUND") {
      return NextResponse.json(
        { error: "Not found." },
        { status: 404, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Unable to serve image." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
