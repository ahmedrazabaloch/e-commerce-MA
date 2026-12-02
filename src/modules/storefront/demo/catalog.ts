/**
 * NON-PRODUCTION DEMO FIXTURES ONLY.
 *
 * These records exist solely to validate product-detail and product-card UI.
 * They are not catalog database rows, are never persisted, and must not be
 * presented as live inventory or real commercial offerings.
 */
import type { StorefrontProduct } from "@/modules/storefront/catalog/types";

export const DEMO_CATALOG_DISCLAIMER =
  "Design preview only — not live inventory or published catalog data.";

export const DEMO_PRODUCTS: StorefrontProduct[] = [
  {
    slug: "demo-editorial-kaftan",
    name: "Editorial Kaftan Study",
    categorySlug: "luxury-pret",
    fabric: "Silk organza sample",
    clothCode: "DEMO-LP-01",
    description:
      "A non-production silhouette study used to validate gallery layout, fabric callouts, size selectors, and quotation CTAs. Specifications are illustrative placeholders only.",
    sizes: ["XS", "S", "M", "L"],
    pricing: { kind: "quotation", label: "Request a quote" },
    availability: "quotation",
    imageTone: "sand",
    relatedSlugs: ["demo-formal-panel", "demo-bridal-veil-study"],
    images: [],
    isDemoFixture: true,
  },
  {
    slug: "demo-formal-panel",
    name: "Formal Panel Study",
    categorySlug: "formals",
    fabric: "Raw silk sample",
    clothCode: "DEMO-FO-02",
    description:
      "A formalwear layout fixture for validating availability states and related-product composition. Not a sellable catalog record.",
    sizes: ["S", "M", "L", "XL"],
    pricing: { kind: "quotation", label: "Custom quotation" },
    availability: "made_to_order",
    imageTone: "ink",
    relatedSlugs: ["demo-editorial-kaftan", "demo-bridal-veil-study"],
    images: [],
    isDemoFixture: true,
  },
  {
    slug: "demo-bridal-veil-study",
    name: "Bridal Veil Study",
    categorySlug: "bridals",
    fabric: "Net with sample embroidery",
    clothCode: "DEMO-BR-03",
    description:
      "Bridal detail fixture for product gallery and atelier CTA validation. Prices and stock are intentionally omitted.",
    sizes: ["One size"],
    pricing: { kind: "quotation", label: "Atelier consultation" },
    availability: "made_to_order",
    imageTone: "ivory",
    relatedSlugs: ["demo-editorial-kaftan", "demo-formal-panel"],
    images: [],
    isDemoFixture: true,
  },
];

export function getDemoProductBySlug(
  slug: string,
): StorefrontProduct | undefined {
  return DEMO_PRODUCTS.find((product) => product.slug === slug);
}

export function getDemoProductsByCategory(
  categorySlug: string,
): StorefrontProduct[] {
  return DEMO_PRODUCTS.filter(
    (product) => product.categorySlug === categorySlug,
  );
}

/**
 * Demo fixtures for explicit development/test previews only.
 * Never use on production customer-facing catalog or search paths.
 * Safe for client components (no database imports).
 */
export function getDemoPreviewProducts(): StorefrontProduct[] {
  if (process.env.NODE_ENV === "production") {
    return [];
  }
  return DEMO_PRODUCTS;
}
