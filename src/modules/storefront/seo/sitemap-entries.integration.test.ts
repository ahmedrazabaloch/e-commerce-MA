import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { createProduct } from "@/modules/catalog/products/product-service";
import {
  archiveProduct,
  publishProduct,
  unpublishProduct,
} from "@/modules/catalog/products/product-lifecycle";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";
import { createCategory } from "@/modules/catalog/taxonomy/category-service";
import { createFabricCode } from "@/modules/catalog/taxonomy/fabric-service";
import { createIntegrationTestPrismaClient } from "@/modules/identity/testing/integration-test-database";
import { listPublishedProductSitemapEntries } from "@/modules/storefront/seo/sitemap-entries";
import { SITE_ORIGIN } from "@/modules/storefront/seo/site";

describe("listPublishedProductSitemapEntries (isolated integration)", () => {
  let prisma: PrismaClient;
  let actorUserId: string;

  beforeAll(async () => {
    const created = await createIntegrationTestPrismaClient();
    prisma = created.prisma;
  }, 120_000);

  afterAll(async () => {
    await resetCatalogIntegrationFixtures(prisma);
    await prisma.user.deleteMany({
      where: { email: { endsWith: "@seo-sitemap.test" } },
    });
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await resetCatalogIntegrationFixtures(prisma);
    const actor = await prisma.user.create({
      data: {
        email: `actor-${randomBytes(4).toString("hex")}@seo-sitemap.test`,
        name: "SEO Sitemap Actor",
      },
    });
    actorUserId = actor.id;
  });

  async function seedTaxonomy() {
    const category = await createCategory(prisma, {
      slug: `cat-${randomBytes(3).toString("hex")}`,
      name: "SEO Category",
      sortOrder: 1,
      actorUserId,
    });
    const fabric = await createFabricCode(prisma, {
      code: `S${randomBytes(2).toString("hex")}`,
      name: "Silk",
      actorUserId,
    });
    return { category, fabric };
  }

  it("includes only published products in active categories", async () => {
    const { category, fabric } = await seedTaxonomy();

    const live = await createProduct(prisma, {
      slug: `live-${randomBytes(2).toString("hex")}`,
      name: "Live Piece",
      description: "Published",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "QUOTATION",
      pricePaisa: null,
      availability: "AVAILABLE",
      sizes: ["M"],
      actorUserId,
    });
    await publishProduct(prisma, { productId: live.id, actorUserId });

    const draft = await createProduct(prisma, {
      slug: `draft-${randomBytes(2).toString("hex")}`,
      name: "Draft Piece",
      description: "Hidden",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "FIXED",
      pricePaisa: "100000",
      availability: "AVAILABLE",
      sizes: ["S"],
      actorUserId,
    });

    const unpublished = await createProduct(prisma, {
      slug: `unpub-${randomBytes(2).toString("hex")}`,
      name: "Unpublished Piece",
      description: "Was live",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "QUOTATION",
      pricePaisa: null,
      availability: "AVAILABLE",
      sizes: ["M"],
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
      slug: `arch-${randomBytes(2).toString("hex")}`,
      name: "Archived Piece",
      description: "Gone",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "QUOTATION",
      pricePaisa: null,
      availability: "AVAILABLE",
      sizes: ["M"],
      actorUserId,
    });
    await publishProduct(prisma, { productId: archived.id, actorUserId });
    await archiveProduct(prisma, { productId: archived.id, actorUserId });

    const entries = await listPublishedProductSitemapEntries(prisma);
    const urls = entries.map((row) => row.url);

    expect(urls).toEqual([`${SITE_ORIGIN}/products/${live.slug}`]);
    expect(urls.some((url) => url.includes(draft.slug))).toBe(false);
    expect(urls.some((url) => url.includes(unpublished.slug))).toBe(false);
    expect(urls.some((url) => url.includes(archived.slug))).toBe(false);
    expect(entries[0]?.lastModified).toBeInstanceOf(Date);
  });
});
