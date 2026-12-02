import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/modules/catalog/products/published-catalog", () => ({
  getNewArrivals: vi.fn(async () => []),
  getPublishedProductBySlug: vi.fn(async () => null),
  getPublishedProductsByCategory: vi.fn(async () => []),
  getPublishedRelatedProducts: vi.fn(async () => []),
  searchPublishedProducts: vi.fn(async () => []),
}));

vi.mock("@/lib/db", () => ({
  getPrismaClient: vi.fn(() => ({})),
}));

import { resolveProductForDetail } from "@/modules/storefront/catalog/products";
import {
  DEMO_CATALOG_DISCLAIMER,
  getDemoPreviewProducts,
} from "@/modules/storefront/demo/catalog";

describe("storefront catalog accessors", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("resolves demo fixtures only as non-production preview products", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const product = await resolveProductForDetail("demo-editorial-kaftan");
    expect(product?.isDemoFixture).toBe(true);
    expect(product?.images).toEqual([]);
    expect(DEMO_CATALOG_DISCLAIMER.toLowerCase()).toContain("not live");
  });

  it("does not resolve demo fixtures as production catalog products", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(
      resolveProductForDetail("demo-editorial-kaftan"),
    ).resolves.toBeNull();
  });

  it("exposes demo preview products without treating them as published inventory", () => {
    vi.stubEnv("NODE_ENV", "development");
    const demos = getDemoPreviewProducts();
    expect(demos.length).toBeGreaterThan(0);
    expect(demos.every((product) => product.isDemoFixture)).toBe(true);
  });

  it("hides demo preview products on production customer-facing paths", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(getDemoPreviewProducts()).toEqual([]);
  });
});
