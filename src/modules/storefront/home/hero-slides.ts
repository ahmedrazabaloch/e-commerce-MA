/**
 * Homepage hero carousel slide catalog.
 *
 * Phase 3: static files under `public/hero/`.
 * Phase 3.1: replace this module's data source with dashboard-managed slides
 * without rewriting the carousel presentation layer.
 */

export type HeroSlide = {
  id: string;
  alt: string;
  mobileAlt?: string | null;
  desktopSrc: string;
  desktopAvifSrc?: string | null;
  mobileSrc: string;
  mobileAvifSrc?: string | null;
  /** CSS object-position for desktop viewport (md+). */
  desktopObjectPosition: string;
  /** CSS object-position for mobile viewport. */
  mobileObjectPosition: string;
};

/** Autoplay interval — single managed timer in the carousel presentation. */
export const HERO_AUTOPLAY_MS = 3000;

/**
 * Mobile art-direction breakpoint for `<picture>` / object-position.
 * Keep in sync with the carousel's `md` layout threshold.
 */
export const HERO_MOBILE_MAX_WIDTH_PX = 767;

/**
 * Visual inspection notes (2026-11-06):
 * - slide-01 desktop: model seated right at pool; face/outfit on right → bias right.
 * - slide-01 mobile: model against wall on right; face upper-right → right / upper.
 * - slide-02 desktop: model centered in boat under florals → center, slightly low.
 * - slide-02 mobile: embroidery torso (face cropped); keep neckline → upper-center.
 * - slide-03 desktop: standing model lower-center in florals → center, lower.
 * - slide-03 mobile: full figure emerald look; face upper-center → center / upper.
 *
 * Actual asset pixel sizes (not the ideal 2560×1100 / 1080×1350 crop):
 * desktop 4608×3072, mobile 3072×4608 — covered via object-fit: cover.
 */
export const HERO_SLIDES: readonly HeroSlide[] = [
  {
    id: "slide-01",
    alt: "Model in a teal embroidered tunic seated at a night poolside",
    mobileAlt:
      "Model in a champagne silk embroidered tunic beside a stone wall at night",
    desktopSrc: "/hero/slide-01-desktop.webp",
    desktopAvifSrc: "/hero/slide-01-desktop.avif",
    mobileSrc: "/hero/slide-01-mobile.webp",
    mobileAvifSrc: "/hero/slide-01-mobile.avif",
    desktopObjectPosition: "78% 40%",
    mobileObjectPosition: "75% 22%",
  },
  {
    id: "slide-02",
    alt: "Model in a peach embroidered ensemble seated in a wooden boat beneath bougainvillea",
    mobileAlt: "Close-up of a deep plum embroidered neckline and sleeve detail",
    desktopSrc: "/hero/slide-02-desktop.webp",
    desktopAvifSrc: "/hero/slide-02-desktop.avif",
    mobileSrc: "/hero/slide-02-mobile.webp",
    mobileAvifSrc: "/hero/slide-02-mobile.avif",
    desktopObjectPosition: "50% 58%",
    mobileObjectPosition: "48% 22%",
  },
  {
    id: "slide-03",
    alt: "Model in a royal blue embroidered tunic standing amid pink bougainvillea",
    mobileAlt:
      "Model in an emerald green embroidered tunic with a crimson dupatta",
    desktopSrc: "/hero/slide-03-desktop.webp",
    desktopAvifSrc: "/hero/slide-03-desktop.avif",
    mobileSrc: "/hero/slide-03-mobile.webp",
    mobileAvifSrc: "/hero/slide-03-mobile.avif",
    desktopObjectPosition: "50% 65%",
    mobileObjectPosition: "50% 30%",
  },
] as const;

export function heroSlideIndex(
  current: number,
  delta: number,
  length: number,
): number {
  if (length <= 0) return 0;
  return (((current + delta) % length) + length) % length;
}

export function heroSlideSourcesForViewport(
  slide: HeroSlide,
  isMobile: boolean,
): { src: string; objectPosition: string } {
  if (isMobile) {
    return {
      src: slide.mobileSrc,
      objectPosition: slide.mobileObjectPosition,
    };
  }
  return {
    src: slide.desktopSrc,
    objectPosition: slide.desktopObjectPosition,
  };
}
