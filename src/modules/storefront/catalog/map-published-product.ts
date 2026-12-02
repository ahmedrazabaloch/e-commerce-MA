import { formatPkrFromPaisa } from "@/modules/catalog/admin/format-price";
import type { PublishedCatalogProductRow } from "@/modules/catalog/products/published-catalog";
import type {
  StorefrontCategory,
  StorefrontProduct,
  StorefrontProductImage,
  WishlistProductSummary,
} from "@/modules/storefront/catalog/types";

const PANEL_TONES = new Set(["ivory", "sand", "rose", "ink", "sage", "blush"]);

export function normalizePanelTone(
  value: string | null | undefined,
): StorefrontCategory["panelTone"] {
  if (value && PANEL_TONES.has(value)) {
    return value as StorefrontCategory["panelTone"];
  }
  return "sand";
}

export function mapPublishedProductToStorefront(
  product: PublishedCatalogProductRow,
): StorefrontProduct {
  const images: StorefrontProductImage[] = product.images.map((image) => ({
    id: image.id,
    alt: image.alt,
    isPrimary: image.isPrimary,
    srcWebp: image.publicWebpPath,
    srcAvif: image.publicAvifPath,
  }));

  const primary =
    images.find((image) => image.isPrimary) ?? images[0] ?? undefined;

  const pricing =
    product.pricingKind === "FIXED"
      ? {
          kind: "fixed" as const,
          amountLabel: formatPkrFromPaisa(product.pricePaisa),
          currencyHint: product.currency,
        }
      : {
          kind: "quotation" as const,
          label: "Request a quote",
        };

  const availability =
    product.pricingKind === "QUOTATION"
      ? ("quotation" as const)
      : product.availability === "MADE_TO_ORDER"
        ? ("made_to_order" as const)
        : ("available" as const);

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    categorySlug: product.category.slug,
    fabric: product.fabricCode?.name ?? undefined,
    clothCode: product.fabricCode?.code ?? undefined,
    description: product.description,
    sizes: product.sizes,
    pricing,
    pricePaisa: product.pricePaisa,
    availability,
    imageTone: normalizePanelTone(product.category.panelTone),
    relatedSlugs: [],
    images,
    primaryImageUrl: primary?.srcWebp ?? null,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    isDemoFixture: false,
  };
}

/** Lean public summary for wishlist batch resolution. */
export function mapPublishedProductToWishlistSummary(
  product: PublishedCatalogProductRow,
): WishlistProductSummary {
  const mapped = mapPublishedProductToStorefront(product);
  const primary =
    mapped.images.find((image) => image.isPrimary) ?? mapped.images[0];

  return {
    slug: mapped.slug,
    name: mapped.name,
    pricing: mapped.pricing,
    pricePaisa: mapped.pricePaisa ?? null,
    primaryImage: primary
      ? {
          srcWebp: primary.srcWebp,
          srcAvif: primary.srcAvif,
          alt: primary.alt,
        }
      : null,
  };
}
