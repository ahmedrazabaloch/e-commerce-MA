import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db";
import {
  isWishlistResolveValidationError,
  resolveWishlistProducts,
} from "@/modules/storefront/wishlist/resolve-wishlist-products";

export const dynamic = "force-dynamic";

/**
 * Read-only batch resolution for local wishlist slugs.
 * Returns only PUBLISHED products in active categories.
 */
export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);

  try {
    const prisma = getPrismaClient();
    const result = await resolveWishlistProducts(prisma, body);
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (isWishlistResolveValidationError(error)) {
      return NextResponse.json(
        { error: "Invalid wishlist resolve payload." },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Unable to resolve wishlist products." },
      { status: 500 },
    );
  }
}
