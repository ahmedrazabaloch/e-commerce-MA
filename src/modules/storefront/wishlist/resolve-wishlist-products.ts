import type { PrismaClient } from "@/generated/prisma/client";
import { getPublishedProductsBySlugs } from "@/modules/catalog/products/published-catalog";
import { mapPublishedProductToWishlistSummary } from "@/modules/storefront/catalog/map-published-product";
import type { WishlistProductSummary } from "@/modules/storefront/catalog/types";
import {
  dedupeWishlistSlugs,
  wishlistResolveBodySchema,
} from "@/modules/storefront/wishlist/resolve-schema";

export type WishlistResolveResult = {
  products: WishlistProductSummary[];
};

/**
 * Validates, deduplicates, and batch-resolves published wishlist products.
 * Never invents products for missing / unpublished / archived slugs.
 */
export async function resolveWishlistProducts(
  prisma: PrismaClient,
  rawBody: unknown,
): Promise<WishlistResolveResult> {
  const parsed = wishlistResolveBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    const error = new Error("Invalid wishlist resolve payload.");
    error.name = "WishlistResolveValidationError";
    throw error;
  }

  const slugs = dedupeWishlistSlugs(parsed.data.slugs);
  if (slugs.length === 0) {
    return { products: [] };
  }

  const rows = await getPublishedProductsBySlugs(prisma, slugs);
  return {
    products: rows.map(mapPublishedProductToWishlistSummary),
  };
}

export function isWishlistResolveValidationError(
  error: unknown,
): error is Error {
  return (
    error instanceof Error && error.name === "WishlistResolveValidationError"
  );
}
