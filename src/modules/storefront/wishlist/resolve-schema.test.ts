import { describe, expect, it } from "vitest";
import {
  dedupeWishlistSlugs,
  wishlistResolveBodySchema,
  WISHLIST_RESOLVE_MAX_SLUGS,
} from "@/modules/storefront/wishlist/resolve-schema";

describe("wishlist resolve schema", () => {
  it("accepts valid kebab-case slugs within the batch limit", () => {
    const parsed = wishlistResolveBodySchema.safeParse({
      slugs: ["silk-kaftan", "formal-panel"],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid slug shapes and oversized batches", () => {
    expect(
      wishlistResolveBodySchema.safeParse({ slugs: ["Not Valid"] }).success,
    ).toBe(false);
    expect(
      wishlistResolveBodySchema.safeParse({
        slugs: Array.from(
          { length: WISHLIST_RESOLVE_MAX_SLUGS + 1 },
          (_, index) => `item-${index}`,
        ),
      }).success,
    ).toBe(false);
  });

  it("deduplicates without dropping first-seen order", () => {
    expect(dedupeWishlistSlugs(["one", "two", "one"])).toEqual(["one", "two"]);
  });
});
