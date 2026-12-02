import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  parseImageVariant,
  serveProductImageResponse,
} from "@/modules/catalog/media/serve";

type RouteContext = {
  params: Promise<{
    productId: string;
    imageId: string;
    variant: string;
  }>;
};

/**
 * Public variants (webp/avif) for PUBLISHED products only.
 * Originals are never served on this route.
 */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const { productId, imageId, variant: rawVariant } = await context.params;
    const variant = parseImageVariant(rawVariant);
    if (!variant || variant === "original") {
      return NextResponse.json(
        { error: "Not found." },
        { status: 404, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const prisma = getPrismaClient();
    return await serveProductImageResponse(prisma, {
      productId,
      imageId,
      variant,
      allowPrivate: false,
      cacheControl: "public, max-age=60, stale-while-revalidate=30",
    });
  } catch (error: unknown) {
    if (error instanceof CatalogDomainError && error.code === "NOT_FOUND") {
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
