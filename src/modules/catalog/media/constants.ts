/** Application constraints for product media (also documented on ProductImage). */
export const PRODUCT_IMAGE_MAX_COUNT = 12;
export const PRODUCT_IMAGE_MAX_BYTES = 15 * 1024 * 1024;
/** Reject decoded images larger than this pixel count (decompression bomb guard). */
export const PRODUCT_IMAGE_MAX_PIXELS = 40_000_000;
export const PRODUCT_IMAGE_MAX_DIMENSION = 8192;
export const PRODUCT_IMAGE_MIN_DIMENSION = 32;

export const PRODUCT_IMAGE_ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type ProductImageAllowedMime =
  (typeof PRODUCT_IMAGE_ALLOWED_MIME)[number];

export type ProductImageVariant = "original" | "webp" | "avif";

export const PRODUCT_IMAGE_PUBLIC_VARIANTS = ["webp", "avif"] as const;
