import { describe, expect, it } from "vitest";
import {
  assertSafeHeroSlideId,
  mediaVersionFromChecksum,
  relativeHeroOriginalPath,
  relativeHeroVariantPath,
} from "@/modules/storefront/hero/paths";
import { HeroDomainError } from "@/modules/storefront/hero/errors";

describe("homepage hero media paths", () => {
  const slideId = `hero_${"a".repeat(32)}`;

  it("builds versioned and unversioned desktop/mobile locators under hero/", () => {
    expect(relativeHeroOriginalPath(slideId, "desktop", "image/webp")).toBe(
      `hero/${slideId}/desktop/original/${slideId}.webp`,
    );
    expect(
      relativeHeroOriginalPath(
        slideId,
        "mobile",
        "image/jpeg",
        "abcdef0123456789",
      ),
    ).toBe(`hero/${slideId}/mobile/original/${slideId}.abcdef0123456789.jpg`);
    expect(relativeHeroVariantPath(slideId, "desktop", "avif")).toBe(
      `hero/${slideId}/desktop/variants/${slideId}.avif`,
    );
  });

  it("rejects unsafe slide ids and never escapes hero/", () => {
    expect(() => assertSafeHeroSlideId("img_abc")).toThrow(HeroDomainError);
    expect(() => assertSafeHeroSlideId("../etc")).toThrow(HeroDomainError);
    const version = mediaVersionFromChecksum("ABCDEF0123456789deadbeef");
    expect(version).toBe("abcdef0123456789");
  });
});
