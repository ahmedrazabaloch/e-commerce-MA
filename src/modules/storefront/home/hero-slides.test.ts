import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  HERO_AUTOPLAY_MS,
  HERO_MOBILE_MAX_WIDTH_PX,
  HERO_SLIDES,
  heroSlideIndex,
  heroSlideSourcesForViewport,
} from "@/modules/storefront/home/hero-slides";

function publicHeroPath(filename: string): string {
  return path.join(process.cwd(), "public", "hero", filename);
}

describe("homepage hero slides catalog", () => {
  it("autoplay interval is exactly 3 seconds", () => {
    expect(HERO_AUTOPLAY_MS).toBe(3000);
  });

  it("exposes three desktop/mobile pairs with object positions", () => {
    expect(HERO_SLIDES).toHaveLength(3);
    for (const slide of HERO_SLIDES) {
      expect(slide.id).toMatch(/^slide-0[1-3]$/);
      expect(slide.desktopSrc).toBe(`/hero/${slide.id}-desktop.webp`);
      expect(slide.mobileSrc).toBe(`/hero/${slide.id}-mobile.webp`);
      expect(slide.desktopObjectPosition.length).toBeGreaterThan(0);
      expect(slide.mobileObjectPosition.length).toBeGreaterThan(0);
      expect(slide.alt.length).toBeGreaterThan(10);
      expect(slide.mobileAlt?.length ?? 0).toBeGreaterThan(10);
    }
  });

  it("points at existing uploaded WebP assets on disk", () => {
    for (const slide of HERO_SLIDES) {
      const desktopFile = slide.desktopSrc.replace("/hero/", "");
      const mobileFile = slide.mobileSrc.replace("/hero/", "");
      expect(fs.existsSync(publicHeroPath(desktopFile))).toBe(true);
      expect(fs.existsSync(publicHeroPath(mobileFile))).toBe(true);
    }
  });

  it("wraps slide indexes for previous/next navigation", () => {
    expect(heroSlideIndex(0, 1, 3)).toBe(1);
    expect(heroSlideIndex(2, 1, 3)).toBe(0);
    expect(heroSlideIndex(0, -1, 3)).toBe(2);
    expect(heroSlideIndex(5, 0, 3)).toBe(2);
    expect(heroSlideIndex(0, 1, 0)).toBe(0);
  });

  it("selects mobile vs desktop sources for the viewport", () => {
    const slide = HERO_SLIDES[0]!;
    expect(heroSlideSourcesForViewport(slide, true)).toEqual({
      src: slide.mobileSrc,
      objectPosition: slide.mobileObjectPosition,
    });
    expect(heroSlideSourcesForViewport(slide, false)).toEqual({
      src: slide.desktopSrc,
      objectPosition: slide.desktopObjectPosition,
    });
  });

  it("keeps the mobile art-direction breakpoint below Tailwind md", () => {
    expect(HERO_MOBILE_MAX_WIDTH_PX).toBe(767);
  });
});

describe("homepage hero presentation contracts", () => {
  function readSrc(...parts: string[]): string {
    return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
  }

  it("keeps slide data separate from the carousel presentation", () => {
    const carousel = readSrc(
      "src/components/storefront/home/hero-carousel.tsx",
    );
    const hero = readSrc("src/components/storefront/home/hero.tsx");
    const homePage = readSrc("src/app/(storefront)/page.tsx");
    const resolver = readSrc(
      "src/modules/storefront/hero/resolve-storefront-hero.ts",
    );
    const slides = readSrc("src/modules/storefront/home/hero-slides.ts");

    expect(slides).toContain("export const HERO_SLIDES");
    expect(slides).toContain("HERO_AUTOPLAY_MS = 3000");
    expect(hero).toContain("slides: readonly HeroSlide[]");
    expect(hero).toContain("HeroCarousel");
    expect(hero).toContain("Clothes made to be loved.");
    expect(hero).toContain("Explore new arrivals");
    expect(hero).not.toContain("Visit the atelier");
    expect(hero).toContain("animate-in fade-in");
    expect(homePage).toContain("resolveStorefrontHeroSlides");
    expect(resolver).toContain("HERO_SLIDES");
    expect(carousel).toContain("HERO_AUTOPLAY_MS");
    expect(carousel).toContain("prefers-reduced-motion");
    expect(carousel).toContain("clearInterval");
    expect(carousel).toContain("setInterval");
    expect(carousel).toContain("onMouseEnter");
    expect(carousel).toContain("onFocusCapture");
    expect(carousel).toContain("<picture>");
    expect(carousel).toContain('fetchPriority={index === 0 ? "high" : "low"}');
  });

  it("does not hardcode slide paths inside the carousel module", () => {
    const carousel = readSrc(
      "src/components/storefront/home/hero-carousel.tsx",
    );
    expect(carousel).not.toContain("/hero/slide-01");
    expect(carousel).not.toContain("/hero/slide-02");
    expect(carousel).not.toContain("/hero/slide-03");
  });

  it("removes full-bleed espresso image veils from the carousel", () => {
    const carousel = readSrc(
      "src/components/storefront/home/hero-carousel.tsx",
    );
    expect(carousel).not.toContain(
      "from-brand-espresso/75 via-brand-espresso/45 to-brand-espresso/25",
    );
    expect(carousel).not.toContain("bg-brand-espresso/20");
    expect(carousel).not.toContain("Subtle espresso veil");
    expect(carousel).not.toContain("bg-gradient-to-r");
    // Carousel must not reintroduce a full-inset image wash.
    expect(carousel).not.toMatch(
      /pointer-events-none absolute inset-0 bg-gradient-to-r/,
    );
    expect(carousel).not.toMatch(
      /bg-brand-espresso\/\d+\s+pointer-events-none absolute inset-0/,
    );
  });

  it("keeps hero copy in a compact bottom-left block leaving photography unobstructed", () => {
    const hero = readSrc("src/components/storefront/home/hero.tsx");
    const carousel = readSrc(
      "src/components/storefront/home/hero-carousel.tsx",
    );

    expect(hero).toContain("Compact bottom-left editorial block");
    expect(hero).toContain("items-end justify-start");
    expect(hero).toContain("sm:max-w-[22.5rem]");
    expect(hero).not.toContain("max-w-xl");
    expect(hero).toContain("Clothes made to be loved.");
    expect(hero).toContain("Explore new arrivals");
    expect(hero).not.toContain("Visit the atelier");
    expect(hero).toContain("animate-in fade-in");

    // Copy overlay styling lives on Hero, not across the carousel image stack.
    expect(carousel).not.toContain("Compact bottom-left editorial block");
    expect(carousel).not.toContain("sm:max-w-[22.5rem]");
  });

  it("defers inactive slides behind Slide 1 readiness and enforces 24px dot targets", () => {
    const carousel = readSrc(
      "src/components/storefront/home/hero-carousel.tsx",
    );
    expect(carousel).toContain("!primaryReadyRef.current");
    expect(carousel).toContain("!primaryReady");
    expect(carousel).toContain("HERO_MOBILE_MAX_WIDTH_PX");
    expect(carousel).toContain("slide.mobileAlt");
    expect(carousel).toContain("min-h-6 min-w-6");
  });
});
