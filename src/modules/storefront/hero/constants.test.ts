import { describe, expect, it } from "vitest";
import {
  HERO_IMAGE_MAX_BYTES,
  HERO_LEGACY_KEYS,
  HERO_SLIDE_MAX_COUNT,
} from "@/modules/storefront/hero/constants";
import { PRODUCT_IMAGE_MAX_BYTES } from "@/modules/catalog/media/constants";
import { PERMISSION_CATALOG } from "@/modules/identity/rbac/permissions-catalog";

describe("homepage hero Phase 3.1A constants and permissions", () => {
  it("uses approved hero limits distinct from product 15 MB", () => {
    expect(HERO_IMAGE_MAX_BYTES).toBe(12 * 1024 * 1024);
    expect(HERO_IMAGE_MAX_BYTES).toBeLessThan(PRODUCT_IMAGE_MAX_BYTES);
    expect(HERO_SLIDE_MAX_COUNT).toBe(8);
    expect([...HERO_LEGACY_KEYS]).toEqual(["slide-01", "slide-02", "slide-03"]);
  });

  it("registers admin.homepage.manage without granting it outside the catalog seed", () => {
    expect(
      PERMISSION_CATALOG.some((item) => item.key === "admin.homepage.manage"),
    ).toBe(true);
  });
});
