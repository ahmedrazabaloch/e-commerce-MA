import { describe, expect, it } from "vitest";
import {
  slideHasBothSlots,
  toHomepageHeroSlideDto,
  toPublicHeroSlide,
  type HomepageHeroSlideRow,
} from "@/modules/storefront/hero/dto";

function baseRow(
  overrides: Partial<HomepageHeroSlideRow> = {},
): HomepageHeroSlideRow {
  return {
    id: `hero_${"b".repeat(32)}`,
    legacyKey: "slide-01",
    sortOrder: 0,
    alt: "Demo",
    desktopObjectPosition: "78% 40%",
    mobileObjectPosition: "75% 22%",
    status: "PUBLISHED",
    isEnabled: true,
    desktopOriginalPath: "hero/x/desktop/original/x.webp",
    desktopOriginalMime: "image/webp",
    desktopOriginalBytes: 100,
    desktopWidth: 100,
    desktopHeight: 50,
    desktopWebpPath: "hero/x/desktop/variants/x.webp",
    desktopAvifPath: "hero/x/desktop/variants/x.avif",
    mobileOriginalPath: "hero/x/mobile/original/x.webp",
    mobileOriginalMime: "image/webp",
    mobileOriginalBytes: 100,
    mobileWidth: 50,
    mobileHeight: 100,
    mobileWebpPath: "hero/x/mobile/variants/x.webp",
    mobileAvifPath: "hero/x/mobile/variants/x.avif",
    publishedAt: new Date("2026-11-06T00:00:00.000Z"),
    createdAt: new Date("2026-11-06T00:00:00.000Z"),
    updatedAt: new Date("2026-11-06T00:00:00.000Z"),
    ...overrides,
  };
}

describe("homepage hero DTOs", () => {
  it("never exposes filesystem paths and uses API URLs only", () => {
    const dto = toHomepageHeroSlideDto(baseRow());
    const json = JSON.stringify(dto);
    expect(json).not.toContain("hero/x/");
    expect(dto.adminDesktopPreviewPath).toContain("/api/admin/homepage/hero/");
    expect(dto.publicDesktopWebpPath).toContain("/api/media/hero/");
    expect(dto.hasDesktop).toBe(true);
    expect(dto.hasMobile).toBe(true);
  });

  it("maps published rows to the Phase 3 HeroSlide contract", () => {
    const slide = toPublicHeroSlide(baseRow());
    expect(slide.desktopSrc).toContain("/api/media/hero/");
    expect(slide.mobileSrc).toContain("/mobile/webp");
    expect(slide.desktopObjectPosition).toBe("78% 40%");
  });

  it("requires both slots before publish eligibility", () => {
    expect(slideHasBothSlots(baseRow())).toBe(true);
    expect(
      slideHasBothSlots(
        baseRow({ mobileWebpPath: null, mobileOriginalPath: null }),
      ),
    ).toBe(false);
  });
});
