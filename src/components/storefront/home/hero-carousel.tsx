"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  HERO_AUTOPLAY_MS,
  HERO_MOBILE_MAX_WIDTH_PX,
  heroSlideIndex,
  type HeroSlide,
} from "@/modules/storefront/home/hero-slides";

type HeroCarouselProps = {
  slides: readonly HeroSlide[];
  children: ReactNode;
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(`(max-width: ${HERO_MOBILE_MAX_WIDTH_PX}px)`)
    .matches;
}

function preloadSlide(slide: HeroSlide): void {
  if (typeof window === "undefined") return;
  const src = isMobileViewport() ? slide.mobileSrc : slide.desktopSrc;
  const image = new window.Image();
  image.decoding = "async";
  image.src = src;
}

export function HeroCarousel({ slides, children }: HeroCarouselProps) {
  const labelId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pausedRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [mountedIndexes, setMountedIndexes] = useState<ReadonlySet<number>>(
    () => new Set(slides.length > 0 ? [0, slides.length > 1 ? 1 : 0] : []),
  );

  const slideCount = slides.length;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const startTimer = useCallback(() => {
    clearTimer();
    if (
      pausedRef.current ||
      reducedMotionRef.current ||
      slideCount <= 1 ||
      prefersReducedMotion()
    ) {
      return;
    }
    timerRef.current = setInterval(() => {
      setActiveIndex((current) => heroSlideIndex(current, 1, slideCount));
    }, HERO_AUTOPLAY_MS);
  }, [clearTimer, slideCount]);

  const goTo = useCallback(
    (index: number) => {
      if (slideCount <= 0) return;
      const next = heroSlideIndex(index, 0, slideCount);
      setMountedIndexes((prev) => {
        const nextSet = new Set(prev);
        nextSet.add(next);
        nextSet.add(heroSlideIndex(next, 1, slideCount));
        return nextSet;
      });
      setActiveIndex(next);
      if (!pausedRef.current && !reducedMotionRef.current) {
        startTimer();
      }
    },
    [slideCount, startTimer],
  );

  const goDelta = useCallback(
    (delta: number) => {
      goTo(heroSlideIndex(activeIndex, delta, slideCount));
    },
    [activeIndex, goTo, slideCount],
  );

  const updatePaused = useCallback(
    (paused: boolean) => {
      pausedRef.current = paused;
      if (paused) {
        clearTimer();
      } else if (!reducedMotionRef.current) {
        startTimer();
      }
    },
    [clearTimer, startTimer],
  );

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      const matches = motionQuery.matches;
      reducedMotionRef.current = matches;
      setReducedMotion(matches);
      if (matches) {
        clearTimer();
      } else if (!pausedRef.current) {
        startTimer();
      }
    };
    syncMotion();
    motionQuery.addEventListener("change", syncMotion);
    return () => {
      motionQuery.removeEventListener("change", syncMotion);
      clearTimer();
    };
  }, [clearTimer, startTimer]);

  useEffect(() => {
    if (slideCount <= 1) return;
    const next = heroSlideIndex(activeIndex, 1, slideCount);
    setMountedIndexes((prev) => {
      if (prev.has(next)) return prev;
      const nextSet = new Set(prev);
      nextSet.add(next);
      return nextSet;
    });
    const slide = slides[next];
    if (slide) preloadSlide(slide);
  }, [activeIndex, slideCount, slides]);

  function onFocusWithinChange() {
    const root = rootRef.current;
    if (!root) return;
    const active = document.activeElement;
    updatePaused(active !== null && root.contains(active));
  }

  if (slideCount === 0) {
    return (
      <section className="bg-brand-espresso text-brand-ivory relative isolate min-h-[78vh] overflow-hidden">
        {children}
      </section>
    );
  }

  return (
    <section
      ref={rootRef}
      className="bg-brand-espresso text-brand-ivory relative isolate min-h-[78vh] overflow-hidden"
      aria-roledescription="carousel"
      aria-labelledby={labelId}
      onMouseEnter={() => updatePaused(true)}
      onMouseLeave={() => updatePaused(false)}
      onFocusCapture={onFocusWithinChange}
      onBlurCapture={() => {
        // Defer so focus has moved to the next element inside or outside.
        requestAnimationFrame(onFocusWithinChange);
      }}
    >
      <p id={labelId} className="sr-only">
        Homepage hero image carousel
      </p>

      <div className="absolute inset-0" aria-live="polite" aria-atomic="true">
        {slides.map((slide, index) => {
          const isActive = index === activeIndex;
          if (!mountedIndexes.has(index) && !isActive) {
            return null;
          }

          return (
            <div
              key={slide.id}
              className={cn(
                "absolute inset-0",
                reducedMotion
                  ? "transition-none"
                  : "transition-opacity duration-700 ease-out",
                isActive ? "opacity-100" : "pointer-events-none opacity-0",
              )}
              aria-hidden={!isActive}
            >
              <picture>
                <source
                  media={`(max-width: ${HERO_MOBILE_MAX_WIDTH_PX}px)`}
                  srcSet={slide.mobileSrc}
                  width={3072}
                  height={4608}
                />
                <img
                  src={slide.desktopSrc}
                  alt={isActive ? slide.alt : ""}
                  width={4608}
                  height={3072}
                  sizes="100vw"
                  decoding={index === 0 ? "sync" : "async"}
                  fetchPriority={index === 0 ? "high" : "low"}
                  loading={index === 0 ? "eager" : "lazy"}
                  className={cn(
                    "hero-carousel-slide-image absolute inset-0 size-full object-cover",
                    `hero-carousel-slide-${slide.id}`,
                  )}
                  draggable={false}
                />
              </picture>
            </div>
          );
        })}

        {/* Subtle espresso veil for ivory text contrast over photography */}
        <div
          className="from-brand-espresso/75 via-brand-espresso/45 to-brand-espresso/25 pointer-events-none absolute inset-0 bg-gradient-to-r"
          aria-hidden
        />
        <div
          className="bg-brand-espresso/20 pointer-events-none absolute inset-0"
          aria-hidden
        />
      </div>

      <style>{slideObjectPositionCss(slides)}</style>

      <div className="relative z-10">{children}</div>

      {slideCount > 1 ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-4 px-4 pb-6 md:px-8 md:pb-8">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              className="border-brand-ivory/35 text-brand-ivory hover:bg-brand-ivory/10 focus-visible:ring-brand-gold bg-brand-espresso/40 inline-flex size-10 items-center justify-center border backdrop-blur-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
              aria-label="Previous hero image"
              onClick={() => goDelta(-1)}
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              className="border-brand-ivory/35 text-brand-ivory hover:bg-brand-ivory/10 focus-visible:ring-brand-gold bg-brand-espresso/40 inline-flex size-10 items-center justify-center border backdrop-blur-sm transition-colors focus-visible:ring-2 focus-visible:outline-none"
              aria-label="Next hero image"
              onClick={() => goDelta(1)}
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>

          <div
            className="pointer-events-auto flex items-center gap-2"
            role="tablist"
            aria-label="Hero slides"
          >
            {slides.map((slide, index) => {
              const selected = index === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`Show hero image ${index + 1} of ${slideCount}`}
                  className={cn(
                    "focus-visible:ring-brand-gold h-2.5 rounded-full transition-all focus-visible:ring-2 focus-visible:outline-none",
                    selected
                      ? "bg-brand-ivory w-7"
                      : "bg-brand-ivory/45 hover:bg-brand-ivory/70 w-2.5",
                  )}
                  onClick={() => goTo(index)}
                />
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function slideObjectPositionCss(slides: readonly HeroSlide[]): string {
  return slides
    .map((slide) => {
      const selector = `.hero-carousel-slide-${slide.id}`;
      return `${selector}{object-position:${slide.mobileObjectPosition}}@media (min-width:${HERO_MOBILE_MAX_WIDTH_PX + 1}px){${selector}{object-position:${slide.desktopObjectPosition}}}`;
    })
    .join("");
}
