import { describe, expect, it, vi } from "vitest";
import { HERO_SLIDES } from "@/modules/storefront/home/hero-slides";
import { resolveStorefrontHeroSlides } from "@/modules/storefront/hero/resolve-storefront-hero";

function publishedRow(overrides: Record<string, unknown> = {}) {
  return {
    id: `hero_${"c".repeat(32)}`,
    legacyKey: null,
    sortOrder: 0,
    alt: "Live",
    desktopObjectPosition: "50% 50%",
    mobileObjectPosition: "50% 40%",
    status: "PUBLISHED",
    isEnabled: true,
    desktopOriginalPath: "hero/x/desktop/original/x.webp",
    desktopOriginalMime: "image/webp",
    desktopOriginalBytes: 10,
    desktopWidth: 100,
    desktopHeight: 50,
    desktopWebpPath: "hero/x/desktop/variants/x.webp",
    desktopAvifPath: "hero/x/desktop/variants/x.avif",
    mobileOriginalPath: "hero/x/mobile/original/x.webp",
    mobileOriginalMime: "image/webp",
    mobileOriginalBytes: 10,
    mobileWidth: 50,
    mobileHeight: 100,
    mobileWebpPath: "hero/x/mobile/variants/x.webp",
    mobileAvifPath: "hero/x/mobile/variants/x.avif",
    publishedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date("2026-11-06T12:00:00.000Z"),
    ...overrides,
  };
}

describe("resolveStorefrontHeroSlides", () => {
  it("falls back to static slides when hero schema is unavailable", async () => {
    const prisma = {
      homepageHeroSlide: {
        findMany: vi.fn(async () => {
          const error = new Error(
            'Relation "HomepageHeroSlide" does not exist',
          ) as Error & { code?: string };
          error.code = "P2021";
          throw error;
        }),
      },
    };

    const resolved = await resolveStorefrontHeroSlides(prisma as never);
    expect(resolved.source).toBe("static");
    expect(resolved.schemaReady).toBe(false);
    expect(resolved.awaitingImport).toBe(true);
    expect(resolved.slides).toHaveLength(HERO_SLIDES.length);
    expect(resolved.slides[0]?.desktopSrc).toBe(HERO_SLIDES[0]?.desktopSrc);
    expect(prisma.homepageHeroSlide.findMany).toHaveBeenCalledTimes(1);
  });

  it("keeps static slides when schema is ready but the table is empty (pre-import)", async () => {
    const prisma = {
      homepageHeroSlide: {
        findMany: vi.fn(async () => []),
      },
    };

    const resolved = await resolveStorefrontHeroSlides(prisma as never);
    expect(resolved.source).toBe("static");
    expect(resolved.schemaReady).toBe(true);
    expect(resolved.awaitingImport).toBe(true);
    expect(resolved.slides).toEqual([...HERO_SLIDES]);
    expect(prisma.homepageHeroSlide.findMany).toHaveBeenCalledTimes(1);
  });

  it("uses database slides when published rows are present", async () => {
    const prisma = {
      homepageHeroSlide: {
        findMany: vi.fn(async () => [
          publishedRow(),
          publishedRow({ id: `hero_${"d".repeat(32)}`, status: "DRAFT" }),
          publishedRow({ id: `hero_${"e".repeat(32)}`, isEnabled: false }),
        ]),
      },
    };

    const resolved = await resolveStorefrontHeroSlides(prisma as never);
    expect(resolved.source).toBe("database");
    expect(resolved.schemaReady).toBe(true);
    expect(resolved.awaitingImport).toBe(false);
    expect(resolved.slides).toHaveLength(1);
    expect(resolved.slides[0]?.desktopSrc).toContain("/api/media/hero/");
  });

  it("returns an empty slide list when managed rows exist but none are published/enabled", async () => {
    const prisma = {
      homepageHeroSlide: {
        findMany: vi.fn(async () => [
          publishedRow({ status: "DRAFT" }),
          publishedRow({ id: `hero_${"d".repeat(32)}`, isEnabled: false }),
        ]),
      },
    };

    const resolved = await resolveStorefrontHeroSlides(prisma as never);
    expect(resolved.source).toBe("database");
    expect(resolved.schemaReady).toBe(true);
    expect(resolved.awaitingImport).toBe(false);
    expect(resolved.slides).toEqual([]);
  });

  it("rethrows unexpected database errors instead of masking them", async () => {
    const prisma = {
      homepageHeroSlide: {
        findMany: vi.fn(async () => {
          throw new Error("connection refused");
        }),
      },
    };

    await expect(resolveStorefrontHeroSlides(prisma as never)).rejects.toThrow(
      /connection refused/,
    );
  });
});
