import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  REEL_AUTOPLAY_MS,
  REEL_SLIDES,
  reelAllIndexes,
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

  it("keeps every reel index attached for simultaneous media", () => {
    expect([...reelAllIndexes(7)].sort((a, b) => a - b)).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
    expect(reelAllIndexes(0).size).toBe(0);
  });

  it("auto-advances the carousel every five seconds", () => {
    expect(REEL_AUTOPLAY_MS).toBe(5000);
  });
});

describe("homepage reel carousel contracts", () => {
  it("plays all muted looping clips with timed motion and lightbox continuity", () => {
    const carousel = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/storefront/home/reel-carousel.tsx",
      ),
      "utf8",
    );
    expect(carousel).toContain("muted");
    expect(carousel).toContain("playsInline");
    expect(carousel).toContain("loop");
    expect(carousel).toContain('preload="metadata"');
    expect(carousel).toContain("REEL_AUTOPLAY_MS");
    expect(carousel).toContain("setInterval");
    expect(carousel).toContain("IntersectionObserver");
    expect(carousel).toContain('rootMargin: "200px 0px"');
    expect(carousel).toContain("attachedIndexes");
    expect(carousel).toContain("sectionVisibleRef = useRef(false)");
    expect(carousel).toContain("visibilitychange");
    expect(carousel).toContain("prefers-reduced-motion");
    expect(carousel).toContain("playAllEligibleVideos");
    expect(carousel).toContain("pauseAllVideos");
    expect(carousel).toContain("hoverMotionPausedRef");
    expect(carousel).toContain("focusMotionPausedRef");
    expect(carousel).toContain("scale-[1.02]");
    expect(carousel).toContain("transition-transform duration-300 ease-out");
    expect(carousel).not.toContain("opacity-80");
    expect(carousel).not.toContain("scale-[1.05]");
    expect(carousel).toContain("lightboxVideoRef");
    expect(carousel).toContain("requestAnimationFrame");
    expect(carousel).toContain("currentTime");
    expect(carousel).toContain('role="dialog"');
    expect(carousel).toContain("aria-modal");
    expect(carousel).toContain("Escape");
    expect(carousel).toContain('aria-label="Previous reel"');
    expect(carousel).toContain('aria-label="Next reel"');
    expect(carousel).toContain("Pause reel showcase");
    expect(carousel).toContain("Play reel showcase");
    expect(carousel).toContain("manualPlaybackRef");
    expect(carousel).toContain("getLightboxFocusable");
    expect(carousel).toContain("focusin");
    expect(carousel).toContain("lightboxGoDelta");
    expect(carousel).toContain(
      "inert={lightboxIndex !== null ? true : undefined}",
    );
    expect(carousel).toContain("tabIndex={-1}");
    expect(carousel).toContain("min-h-6 min-w-6");
    expect(carousel).not.toContain("pauseAllExcept");
    expect(carousel).not.toContain("reelHotIndexes");
    expect(carousel).not.toContain("onEnded");
  });

  it("allows reduced-motion manual Play without enabling auto-advance", () => {
    const carousel = fs.readFileSync(
      path.join(
        process.cwd(),
        "src/components/storefront/home/reel-carousel.tsx",
      ),
      "utf8",
    );
    expect(carousel).toContain(
      "reducedMotionRef.current && !manualPlaybackRef.current",
    );
    expect(carousel).toContain(
      "Motion stays off under reduced-motion even after manual play",
    );
    expect(carousel).toMatch(
      /if \(reducedMotionRef\.current\) \{\s*manualPlaybackRef\.current = true;/,
    );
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
    expect(showcase).toContain("slides={slides}");
    expect(showcase).not.toContain("bg-[#e7dfd2]");
    expect(home).toContain("<ReelShowcase slides={reels.slides} />");
    expect(home).toContain("resolveStorefrontHeroSlides");
    expect(home).toContain("resolveStorefrontReels");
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
