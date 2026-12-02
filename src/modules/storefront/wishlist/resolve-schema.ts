import { z } from "zod";
import { SLUG_PATTERN } from "@/modules/catalog/validation";

export const WISHLIST_RESOLVE_MAX_SLUGS = 100;

const wishlistSlugSchema = z
  .string()
  .min(1)
  .max(120)
  .regex(SLUG_PATTERN, "slug must be lowercase kebab-case");

export const wishlistResolveBodySchema = z.object({
  slugs: z.array(wishlistSlugSchema).max(WISHLIST_RESOLVE_MAX_SLUGS),
});

export type WishlistResolveBody = z.infer<typeof wishlistResolveBodySchema>;

/** Deduplicate while preserving first-seen order. */
export function dedupeWishlistSlugs(slugs: string[]): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const slug of slugs) {
    if (seen.has(slug)) continue;
    seen.add(slug);
    unique.push(slug);
  }
  return unique;
}
