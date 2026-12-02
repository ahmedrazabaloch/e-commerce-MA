import { describe, expect, it } from "vitest";
import type { PublishedCatalogProductRow } from "@/modules/catalog/products/published-catalog";
import {
  mapPublishedProductToStorefront,
  mapPublishedProductToWishlistSummary,
} from "@/modules/storefront/catalog/map-published-product";

function baseRow(
  overrides: Partial<PublishedCatalogProductRow> = {},
): PublishedCatalogProductRow {
  return {
    id: "prod_1",
    slug: "silk-kaftan",
    name: "Silk Kaftan",
    description: "A refined piece",
    specifications: null,
    pricingKind: "FIXED",
    pricePaisa: "1250000",
    currency: "PKR",
    availability: "AVAILABLE",
    sizes: ["S", "M"],
    seoTitle: "Silk Kaftan | Mehmooda Aftab",
    seoDescription: "Published silk kaftan",
    publishedAt: new Date("2026-01-01T00:00:00.000Z"),
    category: {
      id: "cat_1",
      slug: "luxury-pret",
      name: "Luxury Prèt",
      tagline: "Ready to wear",
      panelTone: "sand",
      isActive: true,
    },
    fabricCode: {
      id: "fab_1",
      code: "LP-01",
      name: "Silk organza",
    },
    images: [
      {
        id: "img_1",
        productId: "prod_1",
        sortOrder: 0,
        alt: "Front",
        isPrimary: true,
        originalMime: "image/jpeg",
        originalBytes: 1000,
        width: 800,
        height: 1000,
        adminPreviewPath:
          "/api/admin/catalog/products/prod_1/images/img_1/webp",
        publicWebpPath: "/api/media/products/prod_1/images/img_1/webp?v=1",
        publicAvifPath: "/api/media/products/prod_1/images/img_1/avif?v=1",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ],
    relatedProductIds: [],
    ...overrides,
  };
}

describe("mapPublishedProductToStorefront", () => {
  it("serializes FIXED pricing as PKR from paisa digit-string", () => {
    const mapped = mapPublishedProductToStorefront(baseRow());
    expect(mapped.pricePaisa).toBe("1250000");
    expect(mapped.pricing).toEqual({
      kind: "fixed",
      amountLabel: "PKR 12,500",
      currencyHint: "PKR",
    });
    expect(mapped.isDemoFixture).toBe(false);
    expect(mapped.primaryImageUrl).toContain("/api/media/products/");
    expect(JSON.stringify(mapped)).not.toContain("originalPath");
  });

  it("maps QUOTATION products to Request a quote without inventing a price", () => {
    const mapped = mapPublishedProductToStorefront(
      baseRow({
        pricingKind: "QUOTATION",
        pricePaisa: null,
        availability: "MADE_TO_ORDER",
      }),
    );
    expect(mapped.pricing).toEqual({
      kind: "quotation",
      label: "Request a quote",
    });
    expect(mapped.availability).toBe("quotation");
    expect(mapped.pricePaisa).toBeNull();
  });

  it("maps wishlist summaries with public image URLs and string paisa only", () => {
    const summary = mapPublishedProductToWishlistSummary(baseRow());
    expect(summary).toEqual({
      slug: "silk-kaftan",
      name: "Silk Kaftan",
      pricing: {
        kind: "fixed",
        amountLabel: "PKR 12,500",
        currencyHint: "PKR",
      },
      pricePaisa: "1250000",
      primaryImage: {
        srcWebp: "/api/media/products/prod_1/images/img_1/webp?v=1",
        srcAvif: "/api/media/products/prod_1/images/img_1/avif?v=1",
        alt: "Front",
      },
    });
    expect(JSON.stringify(summary)).not.toContain("originalPath");
  });
});
