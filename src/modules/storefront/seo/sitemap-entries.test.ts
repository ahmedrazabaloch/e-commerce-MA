import { describe, expect, it } from "vitest";
import { STOREFRONT_CATEGORIES } from "@/modules/storefront/catalog/categories";
import {
  buildCollectionSitemapEntries,
  buildStaticSitemapEntries,
} from "@/modules/storefront/seo/sitemap-entries";
import { SITE_ORIGIN } from "@/modules/storefront/seo/site";

describe("sitemap static and collection entries", () => {
  it("uses absolute canonical URLs for static indexable pages", () => {
    const entries = buildStaticSitemapEntries();
    expect(entries.map((row) => row.url)).toEqual([
      `${SITE_ORIGIN}/`,
      `${SITE_ORIGIN}/about`,
      `${SITE_ORIGIN}/atelier`,
      `${SITE_ORIGIN}/book-appointment`,
      `${SITE_ORIGIN}/custom-order`,
      `${SITE_ORIGIN}/privacy-policy`,
    ]);
    for (const entry of entries) {
      expect(entry.url.includes("localhost")).toBe(false);
      expect(entry.url.includes("www.")).toBe(false);
      expect(entry.lastModified).toBeUndefined();
    }
  });

  it("includes every storefront collection href", () => {
    const entries = buildCollectionSitemapEntries();
    expect(entries).toHaveLength(STOREFRONT_CATEGORIES.length);
    expect(entries.map((row) => row.url).sort()).toEqual(
      STOREFRONT_CATEGORIES.map(
        (category) => `${SITE_ORIGIN}${category.href}`,
      ).sort(),
    );
  });

  it("does not include noindex utility paths", () => {
    const urls = [
      ...buildStaticSitemapEntries(),
      ...buildCollectionSitemapEntries(),
    ].map((row) => row.url);

    for (const blocked of [
      "/search",
      "/bag",
      "/wishlist",
      "/account",
      "/auth/login",
      "/admin",
      "/track-order",
      "/request-quote",
    ]) {
      expect(urls.some((url) => url.endsWith(blocked))).toBe(false);
    }
  });
});
