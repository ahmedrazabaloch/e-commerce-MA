import { getPrismaClient } from "@/lib/db";
import {
  getNewArrivals as queryNewArrivals,
  getPublishedProductBySlug as queryPublishedBySlug,
  getPublishedProductsByCategory as queryPublishedByCategory,
  getPublishedProductsBySlugs as queryPublishedBySlugs,
  getPublishedRelatedProducts as queryPublishedRelated,
  searchPublishedProducts as querySearchPublished,
} from "@/modules/catalog/products/published-catalog";
import {
  mapPublishedProductToStorefront,
  mapPublishedProductToWishlistSummary,
} from "@/modules/storefront/catalog/map-published-product";
import {
  DEMO_PRODUCTS,
  getDemoProductBySlug,
} from "@/modules/storefront/demo/catalog";
import type {
  StorefrontProduct,
  WishlistProductSummary,
} from "@/modules/storefront/catalog/types";

const NEW_ARRIVALS_SLUG = "new-arrivals";

/**
 * Live published catalog listing.
 * `new-arrivals` is a virtual query (publishedAt desc), not a category.
 * Never falls back to demo fixtures.
 */
export async function getPublishedProducts(
  categorySlug?: string,
): Promise<StorefrontProduct[]> {
  const prisma = getPrismaClient();
  if (categorySlug === NEW_ARRIVALS_SLUG || !categorySlug) {
    const rows = await queryNewArrivals(prisma, { take: 48 });
    return rows.map(mapPublishedProductToStorefront);
  }
  const rows = await queryPublishedByCategory(prisma, categorySlug, {
    take: 48,
  });
  return rows.map(mapPublishedProductToStorefront);
}

export async function getNewArrivals(take = 8): Promise<StorefrontProduct[]> {
  const prisma = getPrismaClient();
  const rows = await queryNewArrivals(prisma, { take });
  return rows.map(mapPublishedProductToStorefront);
}

export async function getPublishedProductBySlug(
  slug: string,
): Promise<StorefrontProduct | null> {
  const prisma = getPrismaClient();
  const row = await queryPublishedBySlug(prisma, slug);
  return row ? mapPublishedProductToStorefront(row) : null;
}

/** Batch wishlist resolution — PUBLISHED + active category only. */
export async function getPublishedWishlistSummariesBySlugs(
  slugs: string[],
): Promise<WishlistProductSummary[]> {
  const prisma = getPrismaClient();
  const rows = await queryPublishedBySlugs(prisma, slugs);
  return rows.map(mapPublishedProductToWishlistSummary);
}

export async function getPublishedProductsByCategory(
  categorySlug: string,
): Promise<StorefrontProduct[]> {
  if (categorySlug === NEW_ARRIVALS_SLUG) {
    return getNewArrivals(48);
  }
  const prisma = getPrismaClient();
  const rows = await queryPublishedByCategory(prisma, categorySlug, {
    take: 48,
  });
  return rows.map(mapPublishedProductToStorefront);
}

export async function searchPublishedProducts(
  query: string,
): Promise<StorefrontProduct[]> {
  const prisma = getPrismaClient();
  const rows = await querySearchPublished(prisma, query, { take: 24 });
  return rows.map(mapPublishedProductToStorefront);
}

/**
 * Resolves a product for the PDP.
 * Production: published catalog only.
 * Development/test: demo fixtures remain available for template preview only.
 */
export async function resolveProductForDetail(
  slug: string,
): Promise<StorefrontProduct | null> {
  const published = await getPublishedProductBySlug(slug);
  if (published) {
    return published;
  }

  if (process.env.NODE_ENV === "production") {
    return null;
  }

  return getDemoProductBySlug(slug) ?? null;
}

export async function getRelatedProducts(
  product: StorefrontProduct,
): Promise<StorefrontProduct[]> {
  if (product.isDemoFixture) {
    return DEMO_PRODUCTS.filter((item) =>
      product.relatedSlugs.includes(item.slug),
    );
  }

  if (!product.id) {
    return [];
  }

  const prisma = getPrismaClient();
  const rows = await queryPublishedRelated(prisma, product.id, { take: 4 });
  return rows.map(mapPublishedProductToStorefront);
}
