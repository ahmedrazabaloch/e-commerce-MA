import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  REEL_SLIDES,
  reelHotIndexes,
  reelSlideIndex,
} from "@/modules/storefront/home/reels";

function publicReelPath(filename: string): string {
  return path.join(process.cwd(), "public", "reels", filename);
}

describe("homepage reel slides catalog", () => {
  it("exposes all seven static reel clips in order", () => {
    expect(REEL_SLIDES).toHaveLength(7);
    expect(REEL_SLIDES.map((slide) => slide.id)).toEqual([
      "reel-01",
      "reel-02",
      "reel-03",
      "reel-04",
      "reel-05",
      "reel-06",
      "reel-07",
    ]);
    for (const slide of REEL_SLIDES) {
      expect(slide.src).toBe(`/reels/${slide.id}.mp4`);
      expect(slide.label.length).toBeGreaterThan(0);
    }
  });

  it("points at existing uploaded MP4 assets on disk", () => {
    for (const slide of REEL_SLIDES) {
      const filename = slide.src.replace("/reels/", "");
      expect(fs.existsSync(publicReelPath(filename))).toBe(true);
      expect(filename.endsWith(".mp4")).toBe(true);
    }
  });

  it("wraps reel indexes for previous/next navigation", () => {
    expect(reelSlideIndex(0, 1, 7)).toBe(1);
    expect(reelSlideIndex(6, 1, 7)).toBe(0);
    expect(reelSlideIndex(0, -1, 7)).toBe(6);
    expect(reelSlideIndex(0, 1, 0)).toBe(0);
  });

  it("keeps only the active and next reels hot for media attachment", () => {
    expect([...reelHotIndexes(0, 7)].sort()).toEqual([0, 1]);
    expect([...reelHotIndexes(6, 7)].sort()).toEqual([0, 6]);
  });
});

describe("homepage reel carousel contracts", () => {
  it("autoplays muted with playsInline and metadata preload", () => {
    const carousel = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/storefront/home/reel-carousel.tsx",
      ),
      "utf8",
    );
    expect(carousel).toContain("muted");
    expect(carousel).toContain("playsInline");
    expect(carousel).toContain('preload={attachSrc ? "metadata" : "none"}');
    expect(carousel).toContain("prefers-reduced-motion");
    expect(carousel).toContain("onEnded");
    expect(carousel).toContain('aria-label="Previous reel"');
    expect(carousel).toContain('aria-label="Next reel"');
    expect(carousel).toContain("Pause reel");
    expect(carousel).toContain("Play reel");
    expect(carousel).not.toContain("setInterval");
  });

  it("preserves the showcase heading and wires the carousel", () => {
    const showcase = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/storefront/home/reel-showcase.tsx",
      ),
      "utf8",
    );
    const home = fs.readFileSync(
      path.join(process.cwd(), "src/app/(storefront)/page.tsx"),
      "utf8",
    );
    expect(showcase).toContain("Moments from the making");
    expect(showcase).toContain("ReelCarousel");
    expect(showcase).not.toContain("bg-[#e7dfd2]");
    expect(home).toContain("<ReelShowcase />");
    expect(home).toContain("resolveStorefrontHeroSlides");
  });

  it("does not alter the hero carousel module", () => {
    const heroCarousel = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/storefront/home/hero-carousel.tsx",
      ),
      "utf8",
    );
    expect(heroCarousel).toContain("HERO_AUTOPLAY_MS");
    expect(heroCarousel).not.toContain("/reels/");
  });
});
