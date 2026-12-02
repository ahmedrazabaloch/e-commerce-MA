import type { PrismaClient } from "@/generated/prisma/client";

export type CatalogOverviewMetrics = {
  totalProducts: number;
  publishedProducts: number;
  draftProducts: number;
  archivedProducts: number;
  unpublishedProducts: number;
  categoryCount: number;
  fabricCodeCount: number;
};

/** Real database-derived catalog metrics only — no invented analytics. */
export async function getCatalogOverviewMetrics(
  prisma: PrismaClient,
): Promise<CatalogOverviewMetrics> {
  const [
    totalProducts,
    publishedProducts,
    draftProducts,
    archivedProducts,
    unpublishedProducts,
    categoryCount,
    fabricCodeCount,
  ] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { status: "PUBLISHED" } }),
    prisma.product.count({ where: { status: "DRAFT" } }),
    prisma.product.count({ where: { status: "ARCHIVED" } }),
    prisma.product.count({ where: { status: "UNPUBLISHED" } }),
    prisma.category.count(),
    prisma.fabricCode.count(),
  ]);

  return {
    totalProducts,
    publishedProducts,
    draftProducts,
    archivedProducts,
    unpublishedProducts,
    categoryCount,
    fabricCodeCount,
  };
}
