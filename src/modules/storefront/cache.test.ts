import { beforeEach, describe, expect, it, vi } from "vitest";

const cacheMocks = vi.hoisted(() => ({
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
  unstableCache: vi.fn((fn: (...args: unknown[]) => Promise<unknown>) => fn),
}));

vi.mock("next/cache", () => ({
  revalidateTag: cacheMocks.revalidateTag,
  revalidatePath: cacheMocks.revalidatePath,
  unstable_cache: cacheMocks.unstableCache,
}));

import {
  createStorefrontCachedReader,
  invalidateStorefrontCatalogCache,
  invalidateStorefrontHeroCache,
  invalidateStorefrontHomepageContentCache,
  invalidateStorefrontReelsCache,
  STOREFRONT_TAG_CATALOG,
  STOREFRONT_TAG_CONTENT,
  STOREFRONT_TAG_HERO,
  STOREFRONT_TAG_REELS,
} from "@/modules/storefront/cache";

describe("storefront server cache & admin invalidation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers tagged readers and falls back safely outside Next static generation store", async () => {
    const loader = vi.fn().mockResolvedValue({ ok: true });
    cacheMocks.unstableCache.mockImplementationOnce(() => async () => {
      throw new Error(
        "Invariant: incrementalCache missing in test environment",
      );
    });

    const reader = createStorefrontCachedReader(
      ["test-key"],
      [STOREFRONT_TAG_HERO],
      loader,
    );
    await expect(reader()).resolves.toEqual({ ok: true });
    expect(loader).toHaveBeenCalledTimes(1);
    expect(cacheMocks.unstableCache).toHaveBeenCalledWith(
      loader,
      ["test-key"],
      {
        tags: [STOREFRONT_TAG_HERO],
        revalidate: 60,
      },
    );
  });

  it("invalidates hero, reels, homepage content, and catalog tags + storefront paths", () => {
    invalidateStorefrontHeroCache();
    expect(cacheMocks.revalidateTag).toHaveBeenCalledWith(STOREFRONT_TAG_HERO);
    expect(cacheMocks.revalidatePath).toHaveBeenCalledWith("/");

    invalidateStorefrontReelsCache();
    expect(cacheMocks.revalidateTag).toHaveBeenCalledWith(STOREFRONT_TAG_REELS);

    invalidateStorefrontHomepageContentCache();
    expect(cacheMocks.revalidateTag).toHaveBeenCalledWith(
      STOREFRONT_TAG_CONTENT,
    );

    invalidateStorefrontCatalogCache();
    expect(cacheMocks.revalidateTag).toHaveBeenCalledWith(
      STOREFRONT_TAG_CATALOG,
    );
    expect(cacheMocks.revalidatePath).toHaveBeenCalledWith(
      "/collections/[slug]",
      "page",
    );
    expect(cacheMocks.revalidatePath).toHaveBeenCalledWith(
      "/products/[slug]",
      "page",
    );
  });
});
