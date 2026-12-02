import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";
import {
  parseHomepageContentImageVariant,
  serveHomepageContentImageResponse,
} from "@/modules/storefront/homepage-content/serve";

type RouteContext = {
  params: Promise<{
    itemId: string;
    variant: string;
  }>;
};

/**
 * Public homepage content image variants (webp/avif) for enabled items in IMAGE mode only.
 * Originals and disabled/placeholder items are never exposed on this route.
 */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const { itemId, variant: rawVariant } = await context.params;
    const variant = parseHomepageContentImageVariant(rawVariant);
    if (!variant || variant === "original") {
      return NextResponse.json(
        { error: "Not found." },
        { status: 404, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const prisma = getPrismaClient();
    return await serveHomepageContentImageResponse(prisma, {
      itemId,
      variant,
      allowPrivate: false,
      cacheControl: "public, max-age=30, must-revalidate",
    });
  } catch (error: unknown) {
    if (
      error instanceof HomepageContentDomainError &&
      error.code === "NOT_FOUND"
    ) {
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
