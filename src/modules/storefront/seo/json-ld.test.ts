import { describe, expect, it } from "vitest";
import type { StorefrontProduct } from "@/modules/storefront/catalog/types";
import {
  buildOrganizationJsonLd,
  buildProductJsonLd,
  buildWebSiteJsonLd,
} from "@/modules/storefront/seo/json-ld";
import { SITE_ORIGIN } from "@/modules/storefront/seo/site";

function baseProduct(
  overrides: Partial<StorefrontProduct> = {},
): StorefrontProduct {
  return {
    slug: "ivory-robe",
    name: "Ivory Robe",
    categorySlug: "luxury-pret",
    fabric: "Silk organza",
    clothCode: "FAB01",
    description: "A refined atelier robe.",
    sizes: ["S", "M"],
    pricing: { kind: "quotation", label: "Request a quote" },
    pricePaisa: null,
    availability: "quotation",
    imageTone: "sand",
    relatedSlugs: [],
    images: [
      {
        id: "img1",
        alt: "Ivory robe front",
        isPrimary: true,
        srcWebp: "/api/media/products/p1/images/img1/webp",
        srcAvif: "/api/media/products/p1/images/img1/avif",
      },
    ],
    primaryImageUrl: "/api/media/products/p1/images/img1/webp",
    isDemoFixture: false,
    ...overrides,
  };
}

describe("SEO JSON-LD builders", () => {
  it("builds Organization and WebSite with the canonical origin", () => {
    const org = buildOrganizationJsonLd();
    expect(org["@type"]).toBe("Organization");
    expect(org.url).toBe(SITE_ORIGIN);
    expect(org).not.toHaveProperty("sameAs");
    expect(org).not.toHaveProperty("email");
    expect(org).not.toHaveProperty("openingHours");

    const site = buildWebSiteJsonLd();
    expect(site["@type"]).toBe("WebSite");
    expect(site.url).toBe(SITE_ORIGIN);
    expect(site).not.toHaveProperty("potentialAction");
  });

  it("omits Offer for QUOTATION products", () => {
    const json = buildProductJsonLd(baseProduct());
    expect(json["@type"]).toBe("Product");
    expect(json.offers).toBeUndefined();
    expect(json.url).toBe(`${SITE_ORIGIN}/products/ivory-robe`);
    expect(JSON.parse(JSON.stringify(json))).toEqual(json);
  });

  it("adds PKR Offer only for FIXED products with positive paisa", () => {
    const withOffer = buildProductJsonLd(
      baseProduct({
        pricing: {
          kind: "fixed",
          amountLabel: "PKR 12,500",
          currencyHint: "PKR",
        },
        pricePaisa: "1250000",
        availability: "available",
      }),
    );
    expect(withOffer.offers).toEqual({
      "@type": "Offer",
      url: `${SITE_ORIGIN}/products/ivory-robe`,
      priceCurrency: "PKR",
      price: "12500.00",
    });
    expect(withOffer.offers).not.toHaveProperty("availability");
    expect(withOffer).not.toHaveProperty("aggregateRating");

    const zeroPrice = buildProductJsonLd(
      baseProduct({
        pricing: { kind: "fixed", amountLabel: "PKR 0" },
        pricePaisa: "0",
        availability: "available",
      }),
    );
    expect(zeroPrice.offers).toBeUndefined();
  });
});
