export const HOMEPAGE_CONTENT_IMAGE_MAX_BYTES = 12 * 1024 * 1024;
export const HOMEPAGE_CONTENT_IMAGE_MAX_PIXELS = 40_000_000;
export const HOMEPAGE_CONTENT_IMAGE_MAX_DIMENSION = 8192;
export const HOMEPAGE_CONTENT_IMAGE_MIN_DIMENSION = 32;
export const HOMEPAGE_CONTENT_TEMPLATE_MAX_COUNT = 12;

export const HOMEPAGE_CONTENT_ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type HomepageContentImageAllowedMime =
  (typeof HOMEPAGE_CONTENT_ALLOWED_MIME)[number];

export type HomepageContentImageVariant = "original" | "webp" | "avif";

export const HOMEPAGE_CONTENT_PUBLIC_VARIANTS = ["webp", "avif"] as const;

export const SLOT_KEY_JUST_FROM_ATELIER = "just-from-atelier-banner" as const;
export const SLOT_KEY_PRIVATE_APPOINTMENTS =
  "private-appointments-karachi" as const;
export const SLOT_KEY_BRAND_INTRODUCTION =
  "brand-introduction-editorial" as const;

export const TEMPLATE_STUDY_DEFAULT_SLOT_KEYS = [
  "template-study-editorial-kaftan",
  "template-study-formal-panel",
  "template-study-bridal-veil",
] as const;

export const SINGLETON_SECTION_KEYS = [
  "JUST_FROM_ATELIER",
  "PRIVATE_APPOINTMENTS",
  "BRAND_INTRODUCTION",
] as const;

export const ALL_HOMEPAGE_CONTENT_SECTION_KEYS = [
  "JUST_FROM_ATELIER",
  "TEMPLATE_PREVIEW",
  "PRIVATE_APPOINTMENTS",
  "BRAND_INTRODUCTION",
] as const;
