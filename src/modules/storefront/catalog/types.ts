export type ProductAvailability =
  "available" | "made_to_order" | "quotation" | "sold_out";

export type PricingMode =
  | { kind: "fixed"; amountLabel: string; currencyHint?: string }
  | { kind: "quotation"; label: string };

export type StorefrontCategory = {
  slug: string;
  name: string;
  tagline: string;
  href: string;
  /** Editorial tone for empty visual panels — not product photography. */
  panelTone: "ivory" | "sand" | "rose" | "ink" | "sage" | "blush";
  /** Optional category card photography; falls back to Coming Soon panel when missing or broken. */
  image?: {
    srcWebp: string;
    srcAvif?: string;
    alt?: string;
  } | null;
};

export type StorefrontProductImage = {
  id: string;
  alt: string | null;
  isPrimary: boolean;
  /** Public WebP URL (PUBLISHED products only at serve time). */
  srcWebp: string;
  /** Public AVIF URL (PUBLISHED products only at serve time). */
  srcAvif: string;
};

export type StorefrontProduct = {
  id?: string;
  slug: string;
  name: string;
  categorySlug: string;
  fabric?: string;
  clothCode?: string;
  description: string;
  sizes: string[];
  pricing: PricingMode;
  /** Digit-string paisa for FIXED products; null for quotation. */
  pricePaisa?: string | null;
  availability: ProductAvailability;
  imageTone: StorefrontCategory["panelTone"];
  relatedSlugs: string[];
  images: StorefrontProductImage[];
  primaryImageUrl?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  /** True only for non-production visual fixtures. Never treat as live inventory. */
  isDemoFixture: boolean;
};

/** Public wishlist line — published catalog fields only. */
export type WishlistProductSummary = {
  slug: string;
  name: string;
  pricing: PricingMode;
  /** Digit-string paisa for FIXED; null for quotation. */
  pricePaisa: string | null;
  primaryImage: Pick<
    StorefrontProductImage,
    "srcWebp" | "srcAvif" | "alt"
  > | null;
};
