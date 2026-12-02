import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  archiveProduct,
  publishProduct,
  unpublishProduct,
} from "@/modules/catalog/products/product-lifecycle";
import { createProduct } from "@/modules/catalog/products/product-service";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";
import { createCategory } from "@/modules/catalog/taxonomy/category-service";
import { createFabricCode } from "@/modules/catalog/taxonomy/fabric-service";
import { createIntegrationTestPrismaClient } from "@/modules/identity/testing/integration-test-database";
import {
  dedupeWishlistSlugs,
  WISHLIST_RESOLVE_MAX_SLUGS,
} from "@/modules/storefront/wishlist/resolve-schema";
import {
  isWishlistResolveValidationError,
  resolveWishlistProducts,
} from "@/modules/storefront/wishlist/resolve-wishlist-products";

describe("wishlist published resolve (isolated PostgreSQL)", () => {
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
        where: { email: { endsWith: "@wishlist-resolve.test" } },
      });
      await prisma.$disconnect();
    }
  });

  beforeEach(async () => {
    await resetCatalogIntegrationFixtures(prisma);
    const actor = await prisma.user.create({
      data: {
        email: `actor-${randomBytes(4).toString("hex")}@wishlist-resolve.test`,
        name: "Wishlist Resolve Actor",
      },
    });
    actorUserId = actor.id;
  });

  async function seedCategory() {
    return createCategory(prisma, {
      slug: `wish-${randomBytes(3).toString("hex")}`,
      name: "Wishlist Category",
      sortOrder: 1,
      actorUserId,
    });
  }

  it("returns published product details with string pricing and public images only", async () => {
    const category = await seedCategory();
    const fabric = await createFabricCode(prisma, {
      code: `W${randomBytes(2).toString("hex")}`,
      name: "Silk",
      actorUserId,
    });
    const product = await createProduct(prisma, {
      slug: "wishlist-live-piece",
      name: "Wishlist Live Piece",
      description: "Published for wishlist",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "FIXED",
      pricePaisa: "1999900",
      availability: "AVAILABLE",
      sizes: ["M"],
      actorUserId,
    });
    await publishProduct(prisma, { productId: product.id, actorUserId });

    await prisma.productImage.create({
      data: {
        productId: product.id,
        sortOrder: 0,
        alt: "Front",
        isPrimary: true,
        originalMime: "image/jpeg",
        originalBytes: 1024,
        width: 800,
        height: 1000,
        checksum: "sha256-wishlist-fixture",
        originalPath: "private/must-not-leak.jpg",
        webpPath: "derived/webp.webp",
        avifPath: "derived/avif.avif",
      },
    });

    const result = await resolveWishlistProducts(prisma, {
      slugs: ["wishlist-live-piece", "wishlist-live-piece", "missing-slug"],
    });

    expect(result.products).toHaveLength(1);
    expect(result.products[0]).toMatchObject({
      slug: "wishlist-live-piece",
      name: "Wishlist Live Piece",
      pricePaisa: "1999900",
      pricing: {
        kind: "fixed",
        amountLabel: "PKR 19,999",
        currencyHint: "PKR",
      },
    });
    expect(result.products[0]?.primaryImage?.srcWebp).toContain(
      `/api/media/products/${product.id}/images/`,
    );
    expect(JSON.stringify(result)).not.toContain("originalPath");
    expect(JSON.stringify(result)).not.toContain("private/must-not-leak");
  });

  it("omits unpublished and archived products without inventing details", async () => {
    const category = await seedCategory();
    const live = await createProduct(prisma, {
      slug: "still-published",
      name: "Still Published",
      description: "x",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    const unpublished = await createProduct(prisma, {
      slug: "was-published",
      name: "Was Published",
      description: "x",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });
    const archived = await createProduct(prisma, {
      slug: "now-archived",
      name: "Now Archived",
      description: "x",
      categoryId: category.id,
      pricingKind: "QUOTATION",
      availability: "AVAILABLE",
      actorUserId,
    });

    await publishProduct(prisma, { productId: live.id, actorUserId });
    await publishProduct(prisma, { productId: unpublished.id, actorUserId });
    await unpublishProduct(prisma, {
      productId: unpublished.id,
      actorUserId,
    });
    await publishProduct(prisma, { productId: archived.id, actorUserId });
    await archiveProduct(prisma, { productId: archived.id, actorUserId });

    const result = await resolveWishlistProducts(prisma, {
      slugs: ["still-published", "was-published", "now-archived", "gone"],
    });

    expect(result.products.map((row) => row.slug)).toEqual(["still-published"]);
    expect(result.products[0]?.pricing).toEqual({
      kind: "quotation",
      label: "Request a quote",
    });
  });

  it("rejects invalid payloads and enforces the slug cap", async () => {
    await expect(
      resolveWishlistProducts(prisma, { slugs: ["Bad_Slug"] }),
    ).rejects.toSatisfy(isWishlistResolveValidationError);

    await expect(
      resolveWishlistProducts(prisma, {
        slugs: Array.from(
          { length: WISHLIST_RESOLVE_MAX_SLUGS + 1 },
          (_, index) => `slug-${index}`,
        ),
      }),
    ).rejects.toSatisfy(isWishlistResolveValidationError);
  });

  it("deduplicates requested slugs while preserving order", () => {
    expect(dedupeWishlistSlugs(["a", "b", "a", "c", "b"])).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
});
