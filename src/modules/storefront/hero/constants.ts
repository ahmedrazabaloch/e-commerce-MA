/** Homepage hero media constraints (independent of product image limits). */

export const HERO_SLIDE_MAX_COUNT = 8;
export const HERO_IMAGE_MAX_BYTES = 12 * 1024 * 1024;
/** Reject decoded images larger than this pixel count (decompression bomb guard). */
export const HERO_IMAGE_MAX_PIXELS = 40_000_000;
export const HERO_IMAGE_MAX_DIMENSION = 8192;
export const HERO_IMAGE_MIN_DIMENSION = 32;

export const HERO_IMAGE_ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type HeroImageAllowedMime = (typeof HERO_IMAGE_ALLOWED_MIME)[number];

export type HeroImageSlot = "desktop" | "mobile";

export type HeroImageVariant = "original" | "webp" | "avif";

export const HERO_IMAGE_PUBLIC_VARIANTS = ["webp", "avif"] as const;

export const HERO_LEGACY_KEYS = ["slide-01", "slide-02", "slide-03"] as const;

export type HeroLegacyKey = (typeof HERO_LEGACY_KEYS)[number];
