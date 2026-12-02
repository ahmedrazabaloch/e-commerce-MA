import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Phase D4-C3 wishlist and bag toast contracts", () => {
  it("toasts wishlist add and remove with distinct messages and stable ids", () => {
    const source = readSrc("src/components/storefront/store-provider.tsx");

    expect(source).toContain(
      'import { toast } from "@/components/notifications/toast"',
    );
    expect(source).toContain('toast.success("Saved to wishlist"');
    expect(source).toContain("`storefront-wishlist-add-${slug}`");
    expect(source).toContain('toast.info("Removed from wishlist"');
    expect(source).toContain("`storefront-wishlist-remove-${slug}`");
    expect(source).toContain("setWishlistOpen(true)");
  });

  it("toasts bag add only when the bag changes and always toasts remove", () => {
    const source = readSrc("src/components/storefront/store-provider.tsx");

    expect(source).toContain('toast.success("Added to bag"');
    expect(source).toContain("`storefront-bag-add-${item.slug}`");
    expect(source).toContain('toast.success("Removed from bag"');
    expect(source).toContain("`storefront-bag-remove-${slug}`");
    expect(source).toContain("setBagOpen(true)");

    const addIndex = source.indexOf("const addToBag = useCallback");
    const removeIndex = source.indexOf("const removeFromBag = useCallback");
    expect(addIndex).toBeGreaterThan(-1);
    expect(removeIndex).toBeGreaterThan(addIndex);
    const addBlock = source.slice(addIndex, removeIndex);
    expect(addBlock).toContain("let added = false");
    expect(addBlock).toContain("if (added)");
    expect(addBlock).toContain(
      "current.some((entry) => entry.slug === item.slug)",
    );
    // No-op path returns current without toasting.
    expect(addBlock).toMatch(
      /if \(current\.some\([\s\S]*?\) \{\s*return current;/,
    );
  });

  it("does not toast on drawer open helpers or invent quantity updates", () => {
    const source = readSrc("src/components/storefront/store-provider.tsx");
    const bagDrawer = readSrc("src/components/storefront/bag-drawer.tsx");
    const wishlistDrawer = readSrc(
      "src/components/storefront/wishlist-drawer.tsx",
    );

    expect(source).not.toContain("quantity");
    expect(source).not.toContain("toast.error");
    expect(source).not.toMatch(/setBagOpen\(true\)[\s\S]{0,80}toast\./);
    expect(bagDrawer).not.toContain("toast.");
    expect(wishlistDrawer).not.toContain("toast.");
    expect(bagDrawer).toContain("removeFromBag");
    expect(wishlistDrawer).toContain("toggleWishlist");
  });

  it("preserves localStorage persistence keys and avoids new toast packages", () => {
    const source = readSrc("src/components/storefront/store-provider.tsx");
    const pkg = JSON.parse(readSrc("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    expect(source).toContain('WISHLIST_KEY = "ma.storefront.wishlist"');
    expect(source).toContain('BAG_KEY = "ma.storefront.bag"');
    expect(source).toContain(
      "window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist))",
    );
    expect(source).toContain(
      "window.localStorage.setItem(BAG_KEY, JSON.stringify(bag))",
    );
    expect(
      { ...pkg.dependencies, ...pkg.devDependencies }.sonner,
    ).toBeUndefined();
  });
});
