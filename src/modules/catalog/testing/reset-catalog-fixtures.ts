import type { PrismaClient } from "@/generated/prisma/client";

/**
 * Clears catalog commerce rows for isolated integration tests.
 * Does not touch identity/RBAC tables.
 */
export async function resetCatalogIntegrationFixtures(
  prisma: PrismaClient,
): Promise<void> {
  await prisma.quotationInquiry.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.productRelation.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.fabricCode.deleteMany();
  await prisma.auditEvent.deleteMany({
    where: {
      type: {
        in: [
          "CATALOG_PRODUCT_CREATED",
          "CATALOG_PRODUCT_UPDATED",
          "CATALOG_PRODUCT_PUBLISHED",
          "CATALOG_PRODUCT_UNPUBLISHED",
          "CATALOG_PRODUCT_ARCHIVED",
          "CATALOG_PRODUCT_RESTORED",
          "CATALOG_PRODUCT_IMAGE_CHANGED",
          "CATALOG_CATEGORY_CHANGED",
          "CATALOG_FABRIC_CHANGED",
        ],
      },
    },
  });
}
