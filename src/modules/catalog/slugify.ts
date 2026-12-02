import { SLUG_PATTERN } from "@/modules/catalog/validation";

const MAX_SLUG_LENGTH = 120;

/**
 * Derives a lowercase kebab-case catalog slug from a display name.
 * Returns null when the name cannot produce a value matching SLUG_PATTERN
 * (admin must enter the slug manually).
 */
export function slugifyCatalogName(name: string): string | null {
  const ascii = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  const kebab = ascii
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");

  if (!kebab || !SLUG_PATTERN.test(kebab)) {
    return null;
  }

  return kebab;
}

/**
 * Next slug value when the product name changes.
 * Preserves a manually edited slug; otherwise applies slugify (or "" if invalid).
 */
export function nextSlugFromNameChange(options: {
  name: string;
  currentSlug: string;
  slugManuallyEdited: boolean;
}): string {
  if (options.slugManuallyEdited) {
    return options.currentSlug;
  }
  return slugifyCatalogName(options.name) ?? "";
}
