import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { toCatalogProductImageDto } from "@/modules/catalog/media/dto";
import {
  getNewArrivals,
  getPublishedProductBySlug,
  getPublishedProducts,
  getPublishedProductsByCategory,
  getPublishedRelatedProducts,
  searchPublishedProducts,
} from "@/modules/catalog/products/published-catalog";
import {
  archiveProduct,
  publishProduct,
  unpublishProduct,
} from "@/modules/catalog/products/product-lifecycle";
import {
  createProduct,
  setRelatedProducts,
} from "@/modules/catalog/products/product-service";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";
import {
  createCategory,
  deactivateCategory,
} from "@/modules/catalog/taxonomy/category-service";
import { createFabricCode } from "@/modules/catalog/taxonomy/fabric-service";
import { mapPublishedProductToStorefront } from "@/modules/storefront/catalog/map-published-product";
import { createIntegrationTestPrismaClient } from "@/modules/identity/testing/integration-test-database";

describe("published catalog storefront queries (isolated PostgreSQL)", () => {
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
        where: { email: { endsWith: "@published-catalog.test" } },
      });
      await prisma.$disconnect();
    }
  });

  beforeEach(async () => {
    await resetCatalogIntegrationFixtures(prisma);
    const actor = await prisma.user.create({
      data: {
        email: `actor-${randomBytes(4).toString("hex")}@published-catalog.test`,
        name: "Published Catalog Actor",
      },
    });
    actorUserId = actor.id;
  });

  async function seedTaxonomy(slug = `cat-${randomBytes(3).toString("hex")}`) {
    const category = await createCategory(prisma, {
      slug,
      name: `Category ${slug}`,
      sortOrder: 1,
      actorUserId,
    });
    const fabric = await createFabricCode(prisma, {
      code: `Fab${randomBytes(2).toString("hex")}`,
      name: "Silk organza",
      actorUserId,
    });
    return { category, fabric };
  }

  it("returns empty arrays when the catalog has no published products", async () => {
    expect(await getPublishedProducts(prisma)).toEqual([]);
    expect(await getNewArrivals(prisma)).toEqual([]);
    expect(await searchPublishedProducts(prisma, "silk")).toEqual([]);
    expect(await getPublishedProductBySlug(prisma, "missing")).toBeNull();
  });

  it("exposes only PUBLISHED products in active categories", async () => {
    const { category, fabric } = await seedTaxonomy("luxury-pret");

    const draft = await createProduct(prisma, {
      slug: "draft-piece",
      name: "Draft Piece",
      description: "Hidden draft",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "FIXED",
      pricePaisa: "100000",
      availability: "AVAILABLE",
      sizes: ["S"],
      actorUserId,
    });

    const live = await createProduct(prisma, {
      slug: "live-piece",
      name: "Live Piece",
      description: "Visible published piece",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "FIXED",
      pricePaisa: "2500000",
      availability: "AVAILABLE",
      sizes: ["M", "L"],
      actorUserId,
    });
    await publishProduct(prisma, { productId: live.id, actorUserId });

    const unpublished = await createProduct(prisma, {
      slug: "unpublished-piece",
      name: "Unpublished Piece",
      description: "Was live, now hidden",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "MADE_TO_ORDER",
      actorUserId,
    });
    await publishProduct(prisma, {
      productId: unpublished.id,
      actorUserId,
    });
    await unpublishProduct(prisma, {
      productId: unpublished.id,
      actorUserId,
    });

    const archived = await createProduct(prisma, {
      slug: "archived-piece",
      name: "Archived Piece",
      description: "Archived away",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    await publishProduct(prisma, { productId: archived.id, actorUserId });
    await archiveProduct(prisma, { productId: archived.id, actorUserId });

    const listed = await getPublishedProducts(prisma);
    expect(listed.map((row) => row.slug)).toEqual(["live-piece"]);
    expect(await getPublishedProductBySlug(prisma, draft.slug)).toBeNull();
    expect(
      await getPublishedProductBySlug(prisma, unpublished.slug),
    ).toBeNull();
    expect(await getPublishedProductBySlug(prisma, archived.slug)).toBeNull();

    const byCategory = await getPublishedProductsByCategory(
      prisma,
      "luxury-pret",
    );
    expect(byCategory).toHaveLength(1);
    expect(byCategory[0]?.pricePaisa).toBe("2500000");
    expect(typeof byCategory[0]?.pricePaisa).toBe("string");

    const mapped = mapPublishedProductToStorefront(byCategory[0]!);
    expect(mapped.pricing).toEqual({
      kind: "fixed",
      amountLabel: "PKR 25,000",
      currencyHint: "PKR",
    });
    expect(JSON.stringify(mapped)).not.toMatch(/originalPath|\\\\|\/tmp\//i);
  });

  it("orders New Arrivals by publishedAt descending with id secondary", async () => {
    const { category } = await seedTaxonomy();

    const older = await createProduct(prisma, {
      slug: "older-arrival",
      name: "Older Arrival",
      description: "Earlier",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    const newer = await createProduct(prisma, {
      slug: "newer-arrival",
      name: "Newer Arrival",
      description: "Later",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });

    await publishProduct(prisma, { productId: older.id, actorUserId });
    await new Promise((resolve) => setTimeout(resolve, 15));
    await publishProduct(prisma, { productId: newer.id, actorUserId });

    const arrivals = await getNewArrivals(prisma, { take: 10 });
    expect(arrivals.map((row) => row.slug)).toEqual([
      "newer-arrival",
      "older-arrival",
    ]);
  });

  it("filters related products to PUBLISHED rows only", async () => {
    const { category } = await seedTaxonomy();
    const source = await createProduct(prisma, {
      slug: "source-piece",
      name: "Source",
      description: "Has relations",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    const relatedLive = await createProduct(prisma, {
      slug: "related-live",
      name: "Related Live",
      description: "Visible related",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    const relatedDraft = await createProduct(prisma, {
      slug: "related-draft",
      name: "Related Draft",
      description: "Hidden related",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });

    await publishProduct(prisma, { productId: source.id, actorUserId });
    await publishProduct(prisma, { productId: relatedLive.id, actorUserId });
    await setRelatedProducts(prisma, {
      productId: source.id,
      relatedProductIds: [relatedLive.id, relatedDraft.id],
      actorUserId,
    });

    const related = await getPublishedRelatedProducts(prisma, source.id);
    expect(related.map((row) => row.slug)).toEqual(["related-live"]);
  });

  it("searches only published public fields and validates query length", async () => {
    const { category, fabric } = await seedTaxonomy("formals");
    const live = await createProduct(prisma, {
      slug: "formal-silk-panel",
      name: "Formal Silk Panel",
      description: "Panelled formalwear with organza",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "QUOTATION",
      availability: "MADE_TO_ORDER",
      actorUserId,
    });
    await publishProduct(prisma, { productId: live.id, actorUserId });

    const draft = await createProduct(prisma, {
      slug: "draft-silk",
      name: "Draft Silk",
      description: "Should never appear in search",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });

    expect(await searchPublishedProducts(prisma, "a")).toEqual([]);
    expect(await searchPublishedProducts(prisma, "x".repeat(121))).toEqual([]);

    const byName = await searchPublishedProducts(prisma, "Formal Silk");
    expect(byName.map((row) => row.slug)).toEqual(["formal-silk-panel"]);

    const byFabric = await searchPublishedProducts(prisma, fabric.code);
    expect(byFabric.map((row) => row.slug)).toEqual(["formal-silk-panel"]);

    const byCategory = await searchPublishedProducts(prisma, "formals");
    expect(byCategory.map((row) => row.slug)).toEqual(["formal-silk-panel"]);

    const draftHits = await searchPublishedProducts(prisma, "Draft Silk");
    expect(draftHits).toEqual([]);
    expect(draft.status).toBe("DRAFT");
  });

  it("hides products whose category is inactive", async () => {
    const { category } = await seedTaxonomy("bridals");
    const product = await createProduct(prisma, {
      slug: "bridal-veil",
      name: "Bridal Veil",
      description: "Active then hidden with category",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    await publishProduct(prisma, { productId: product.id, actorUserId });
    expect(
      await getPublishedProductBySlug(prisma, product.slug),
    ).not.toBeNull();

    await deactivateCategory(prisma, {
      categoryId: category.id,
      actorUserId,
    });

    expect(await getPublishedProductBySlug(prisma, product.slug)).toBeNull();
    expect(await getPublishedProductsByCategory(prisma, "bridals")).toEqual([]);
    expect(await getNewArrivals(prisma)).toEqual([]);
  });

  it("maps quotation products and public image variant URLs without private paths", async () => {
    const { category } = await seedTaxonomy();
    const product = await createProduct(prisma, {
      slug: "quote-piece",
      name: "Quote Piece",
      description: "Request pricing",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "MADE_TO_ORDER",
      sizes: ["Custom"],
      actorUserId,
    });
    await publishProduct(prisma, { productId: product.id, actorUserId });

    const image = await prisma.productImage.create({
      data: {
        productId: product.id,
        sortOrder: 0,
        alt: "Primary",
        isPrimary: true,
        originalMime: "image/jpeg",
        originalBytes: 2048,
        width: 800,
        height: 1000,
        checksum: "sha256-test-fixture-not-for-production",
        originalPath: "private/should-never-leak.jpg",
        webpPath: "derived/webp.webp",
        avifPath: "derived/avif.avif",
      },
    });

    const row = await getPublishedProductBySlug(prisma, product.slug);
    expect(row).not.toBeNull();
    expect(row!.pricePaisa).toBeNull();
    expect(row!.images).toHaveLength(1);

    const dto = toCatalogProductImageDto(image);
    expect(dto.publicWebpPath).toContain(
      `/api/media/products/${product.id}/images/${image.id}/webp`,
    );
    expect(dto.publicAvifPath).toContain(
      `/api/media/products/${product.id}/images/${image.id}/avif`,
    );
    expect(JSON.stringify(dto)).not.toContain("originalPath");
    expect(JSON.stringify(dto)).not.toContain("private/should-never-leak");

    const mapped = mapPublishedProductToStorefront(row!);
    expect(mapped.pricing).toEqual({
      kind: "quotation",
      label: "Request a quote",
    });
    expect(mapped.images[0]?.srcWebp).toBe(dto.publicWebpPath);
    expect(mapped.images[0]?.srcAvif).toBe(dto.publicAvifPath);
  });
});
