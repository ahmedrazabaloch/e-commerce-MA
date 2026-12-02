import type { PrismaClient } from "@/generated/prisma/client";
import { STOREFRONT_CATEGORIES } from "@/modules/storefront/catalog/categories";
import { absoluteUrl } from "@/modules/storefront/seo/site";

export type SitemapEntry = {
  url: string;
  lastModified?: Date;
};

const PUBLISHED_PAGE_SIZE = 100;

/** Static marketing paths approved for indexing (absolute via SITE_ORIGIN). */
export const INDEXABLE_STATIC_PATHS = [
  "/",
  "/about",
  "/atelier",
  "/book-appointment",
  "/custom-order",
  "/privacy-policy",
] as const;

export function buildStaticSitemapEntries(): SitemapEntry[] {
  return INDEXABLE_STATIC_PATHS.map((pathname) => ({
    url: absoluteUrl(pathname),
  }));
}

export function buildCollectionSitemapEntries(): SitemapEntry[] {
  return STOREFRONT_CATEGORIES.map((category) => ({
    url: absoluteUrl(category.href),
  }));
}

/**
 * Pages all published products for the sitemap using published-only filters.
 * Caller must supply a live Prisma client; failures must propagate (no silent omission).
 */
export async function listPublishedProductSitemapEntries(
  prisma: PrismaClient,
): Promise<SitemapEntry[]> {
  const entries: SitemapEntry[] = [];
  let skip = 0;

  for (;;) {
    const rows = await prisma.product.findMany({
      where: {
        status: "PUBLISHED",
        category: { isActive: true },
      },
      select: {
        slug: true,
        updatedAt: true,
        publishedAt: true,
      },
      orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
      take: PUBLISHED_PAGE_SIZE,
      skip,
    });

    if (rows.length === 0) {
      break;
    }

    for (const row of rows) {
      entries.push({
        url: absoluteUrl(`/products/${row.slug}`),
        lastModified: row.updatedAt ?? row.publishedAt ?? undefined,
      });
    }

    if (rows.length < PUBLISHED_PAGE_SIZE) {
      break;
    }
    skip += PUBLISHED_PAGE_SIZE;
  }

  return entries;
}

export async function buildStorefrontSitemapEntries(
  prisma: PrismaClient,
): Promise<SitemapEntry[]> {
  const products = await listPublishedProductSitemapEntries(prisma);
  return [
    ...buildStaticSitemapEntries(),
    ...buildCollectionSitemapEntries(),
    ...products,
  ];
}
