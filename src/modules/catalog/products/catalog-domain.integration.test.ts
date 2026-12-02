import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AuditEventType, type PrismaClient } from "@/generated/prisma/client";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  archiveProduct,
  publishProduct,
  restoreProduct,
  unpublishProduct,
} from "@/modules/catalog/products/product-lifecycle";
import {
  createProduct,
  getPublishedProductBySlug,
  listProductsForAdmin,
  setRelatedProducts,
  updateProduct,
} from "@/modules/catalog/products/product-service";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";
import {
  activateCategory,
  createCategory,
  deactivateCategory,
} from "@/modules/catalog/taxonomy/category-service";
import {
  createFabricCode,
  deactivateFabricCode,
} from "@/modules/catalog/taxonomy/fabric-service";
import { createIntegrationTestPrismaClient } from "@/modules/identity/testing/integration-test-database";

describe("catalog domain services (isolated PostgreSQL)", () => {
  let prisma: PrismaClient;
  let actorUserId: string;

  beforeAll(async () => {
    const client = await createIntegrationTestPrismaClient();
    prisma = client.prisma;
  }, 120_000);

  afterAll(async () => {
    if (prisma) {
      await resetCatalogIntegrationFixtures(prisma);
      await prisma.user.deleteMany({
        where: { email: { endsWith: "@catalog-domain.test" } },
      });
      await prisma.$disconnect();
    }
  });

  beforeEach(async () => {
    await resetCatalogIntegrationFixtures(prisma);
    const actor = await prisma.user.create({
      data: {
        email: `actor-${randomBytes(4).toString("hex")}@catalog-domain.test`,
        name: "Catalog Actor",
      },
    });
    actorUserId = actor.id;
  });

  async function seedTaxonomy() {
    const category = await createCategory(prisma, {
      slug: `cat-${randomBytes(3).toString("hex")}`,
      name: "Test Category",
      sortOrder: 1,
      actorUserId,
    });
    const fabric = await createFabricCode(prisma, {
      code: `Fab${randomBytes(2).toString("hex")}`,
      name: "Test Fabric",
      actorUserId,
    });
    return { category, fabric };
  }

  it("creates FIXED and QUOTATION products with audit events", async () => {
    const { category, fabric } = await seedTaxonomy();

    const fixed = await createProduct(prisma, {
      slug: "fixed-gown",
      name: "Fixed Gown",
      description: "A fixed-price piece",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "FIXED",
      pricePaisa: "250000",
      availability: "AVAILABLE",
      sizes: ["S", "M"],
      actorUserId,
    });

    const quotation = await createProduct(prisma, {
      slug: "quote-kaftan",
      name: "Quote Kaftan",
      description: "Custom quotation",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      pricePaisa: null,
      availability: "MADE_TO_ORDER",
      sizes: [],
      actorUserId,
    });

    expect(fixed.status).toBe("DRAFT");
    expect(fixed.pricePaisa).toBe("250000");
    expect(fixed.currency).toBe("PKR");
    expect(quotation.pricePaisa).toBeNull();

    const createdEvents = await prisma.auditEvent.count({
      where: { type: AuditEventType.CATALOG_PRODUCT_CREATED },
    });
    expect(createdEvents).toBe(2);
  });

  it("rejects invalid price and currency combinations", async () => {
    const { category } = await seedTaxonomy();

    await expect(
      createProduct(prisma, {
        slug: "bad-fixed",
        name: "Bad Fixed",
        description: "x",
        categoryId: category.id,
        pricingKind: "FIXED",
        pricePaisa: "0",
        availability: "AVAILABLE",
        actorUserId,
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);

    await expect(
      createProduct(prisma, {
        slug: "bad-quote",
        name: "Bad Quote",
        description: "x",
        categoryId: category.id,
        pricingKind: "QUOTATION",
        pricePaisa: "100",
        availability: "AVAILABLE",
        actorUserId,
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);

    await expect(
      createProduct(prisma, {
        slug: "bad-currency",
        name: "Bad Currency",
        description: "x",
        categoryId: category.id,
        pricingKind: "FIXED",
        pricePaisa: "100",
        currency: "USD",
        availability: "AVAILABLE",
        actorUserId,
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);
  });

  it("rejects inactive or missing category and fabric references", async () => {
    const { category, fabric } = await seedTaxonomy();
    await deactivateCategory(prisma, {
      categoryId: category.id,
      actorUserId,
    });
    await deactivateFabricCode(prisma, {
      fabricCodeId: fabric.id,
      actorUserId,
    });

    await expect(
      createProduct(prisma, {
        slug: "inactive-cat",
        name: "Inactive Cat",
        description: "x",
        categoryId: category.id,
        pricingKind: "QUOTATION",
        availability: "AVAILABLE",
        actorUserId,
      }),
    ).rejects.toMatchObject({ code: "INACTIVE_REFERENCE" });

    const active = await createCategory(prisma, {
      slug: `active-${randomBytes(3).toString("hex")}`,
      name: "Active",
      actorUserId,
    });

    await expect(
      createProduct(prisma, {
        slug: "inactive-fab",
        name: "Inactive Fab",
        description: "x",
        categoryId: active.id,
        fabricCodeId: fabric.id,
        pricingKind: "QUOTATION",
        availability: "AVAILABLE",
        actorUserId,
      }),
    ).rejects.toMatchObject({ code: "INACTIVE_REFERENCE" });

    await expect(
      createProduct(prisma, {
        slug: "missing-cat",
        name: "Missing Cat",
        description: "x",
        categoryId: "missing-category-id",
        pricingKind: "QUOTATION",
        availability: "AVAILABLE",
        actorUserId,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("updates product fields without allowing direct publication", async () => {
    const { category } = await seedTaxonomy();
    const product = await createProduct(prisma, {
      slug: "editable-piece",
      name: "Editable",
      description: "before",
      categoryId: category.id,
      pricingKind: "FIXED",
      pricePaisa: "1000",
      availability: "AVAILABLE",
      actorUserId,
    });

    const updated = await updateProduct(prisma, {
      productId: product.id,
      name: "Editable Updated",
      description: "after",
      actorUserId,
    });
    expect(updated.name).toBe("Editable Updated");
    expect(updated.status).toBe("DRAFT");

    await expect(
      updateProduct(prisma, {
        productId: product.id,
        status: "PUBLISHED",
        actorUserId,
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);

    expect(await getPublishedProductBySlug(prisma, product.slug)).toBeNull();
  });

  it("validates every lifecycle transition and publishedAt handling", async () => {
    const { category } = await seedTaxonomy();
    const product = await createProduct(prisma, {
      slug: "lifecycle-piece",
      name: "Lifecycle",
      description: "x",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });

    await expect(
      unpublishProduct(prisma, { productId: product.id, actorUserId }),
    ).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    const published = await publishProduct(prisma, {
      productId: product.id,
      actorUserId,
    });
    expect(published.status).toBe("PUBLISHED");
    expect(published.publishedAt).toBeInstanceOf(Date);

    const firstPublishedAt = published.publishedAt!.getTime();
    await new Promise((resolve) => setTimeout(resolve, 5));

    const unpublished = await unpublishProduct(prisma, {
      productId: product.id,
      actorUserId,
    });
    expect(unpublished.status).toBe("UNPUBLISHED");
    expect(unpublished.unpublishedAt).toBeInstanceOf(Date);

    const republished = await publishProduct(prisma, {
      productId: product.id,
      actorUserId,
    });
    expect(republished.status).toBe("PUBLISHED");
    expect(republished.publishedAt!.getTime()).toBeGreaterThanOrEqual(
      firstPublishedAt,
    );

    const archived = await archiveProduct(prisma, {
      productId: product.id,
      actorUserId,
    });
    expect(archived.status).toBe("ARCHIVED");
    expect(archived.archivedAt).toBeInstanceOf(Date);

    await expect(
      publishProduct(prisma, { productId: product.id, actorUserId }),
    ).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    const restored = await restoreProduct(prisma, {
      productId: product.id,
      actorUserId,
    });
    expect(restored.status).toBe("DRAFT");
    expect(restored.archivedAt).toBeNull();

    expect(await getPublishedProductBySlug(prisma, product.slug)).toBeNull();

    const auditTypes = await prisma.auditEvent.findMany({
      where: {
        type: {
          in: [
            AuditEventType.CATALOG_PRODUCT_PUBLISHED,
            AuditEventType.CATALOG_PRODUCT_UNPUBLISHED,
            AuditEventType.CATALOG_PRODUCT_ARCHIVED,
            AuditEventType.CATALOG_PRODUCT_RESTORED,
          ],
        },
      },
      select: { type: true },
    });
    expect(auditTypes.map((row) => row.type).sort()).toEqual(
      [
        AuditEventType.CATALOG_PRODUCT_ARCHIVED,
        AuditEventType.CATALOG_PRODUCT_PUBLISHED,
        AuditEventType.CATALOG_PRODUCT_PUBLISHED,
        AuditEventType.CATALOG_PRODUCT_RESTORED,
        AuditEventType.CATALOG_PRODUCT_UNPUBLISHED,
      ].sort(),
    );
  });

  it("validates related products and rejects self relations", async () => {
    const { category } = await seedTaxonomy();
    const a = await createProduct(prisma, {
      slug: "rel-a",
      name: "A",
      description: "x",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    const b = await createProduct(prisma, {
      slug: "rel-b",
      name: "B",
      description: "x",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });

    await expect(
      setRelatedProducts(prisma, {
        productId: a.id,
        relatedProductIds: [a.id],
        actorUserId,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION" });

    await expect(
      setRelatedProducts(prisma, {
        productId: a.id,
        relatedProductIds: [b.id, b.id],
        actorUserId,
      }),
    ).rejects.toMatchObject({ code: "VALIDATION" });

    const linked = await setRelatedProducts(prisma, {
      productId: a.id,
      relatedProductIds: [b.id],
      actorUserId,
    });
    expect(linked.relatedProductIds).toEqual([b.id]);
  });

  it("rolls back product creation when related validation fails mid-transaction", async () => {
    const { category } = await seedTaxonomy();
    const before = await prisma.product.count();

    await expect(
      createProduct(prisma, {
        slug: "rollback-piece",
        name: "Rollback",
        description: "x",
        categoryId: category.id,
        pricingKind: "QUOTATION",
        availability: "AVAILABLE",
        relatedProductIds: ["missing-related-id"],
        actorUserId,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(await prisma.product.count()).toBe(before);
    expect(
      await prisma.auditEvent.count({
        where: { type: AuditEventType.CATALOG_PRODUCT_CREATED },
      }),
    ).toBe(0);
  });

  it("deactivates category and fabric without hard delete", async () => {
    const { category, fabric } = await seedTaxonomy();
    await deactivateCategory(prisma, {
      categoryId: category.id,
      actorUserId,
    });
    await deactivateFabricCode(prisma, {
      fabricCodeId: fabric.id,
      actorUserId,
    });

    expect(
      (await prisma.category.findUniqueOrThrow({ where: { id: category.id } }))
        .isActive,
    ).toBe(false);
    expect(
      (await prisma.fabricCode.findUniqueOrThrow({ where: { id: fabric.id } }))
        .isActive,
    ).toBe(false);

    await activateCategory(prisma, {
      categoryId: category.id,
      actorUserId,
    });
    expect(
      (await prisma.category.findUniqueOrThrow({ where: { id: category.id } }))
        .isActive,
    ).toBe(true);

    const categoryAudits = await prisma.auditEvent.count({
      where: { type: AuditEventType.CATALOG_CATEGORY_CHANGED },
    });
    const fabricAudits = await prisma.auditEvent.count({
      where: { type: AuditEventType.CATALOG_FABRIC_CHANGED },
    });
    expect(categoryAudits).toBeGreaterThanOrEqual(2);
    expect(fabricAudits).toBeGreaterThanOrEqual(2);
  });

  it("lists admin products and hides drafts from public accessors", async () => {
    const { category } = await seedTaxonomy();
    const draft = await createProduct(prisma, {
      slug: "list-draft",
      name: "Draft",
      description: "x",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    const live = await createProduct(prisma, {
      slug: "list-live",
      name: "Live",
      description: "x",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    await publishProduct(prisma, { productId: live.id, actorUserId });

    const adminList = await listProductsForAdmin(prisma, {});
    expect(adminList.map((row) => row.slug).sort()).toEqual([
      "list-draft",
      "list-live",
    ]);

    expect(await getPublishedProductBySlug(prisma, draft.slug)).toBeNull();
    expect((await getPublishedProductBySlug(prisma, live.slug))?.slug).toBe(
      "list-live",
    );
  });

  it("requires actorUserId at mutation boundaries (API must authorize separately)", async () => {
    const { category } = await seedTaxonomy();

    await expect(
      createProduct(prisma, {
        slug: "no-actor",
        name: "No Actor",
        description: "x",
        categoryId: category.id,
        pricingKind: "QUOTATION",
        availability: "AVAILABLE",
      }),
    ).rejects.toBeInstanceOf(CatalogDomainError);

    // Domain services do not call requireStaffPermission; callers must.
    expect(createProduct.toString()).not.toMatch(/requireStaffPermission/);
  });
});
