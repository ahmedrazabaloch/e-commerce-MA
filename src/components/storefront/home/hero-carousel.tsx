"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn, deterministicDomId } from "@/lib/utils";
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

function markHeroPrimaryReady(): void {
  if (typeof window === "undefined") return;
  (window as Window & { __maHeroPrimaryReady?: boolean }).__maHeroPrimaryReady =
    true;
  window.dispatchEvent(new CustomEvent("ma:hero-primary-ready"));
}

export function HeroCarousel({ slides, children }: HeroCarouselProps) {
  const labelId = deterministicDomId(
    "hero-carousel-label",
    slides.map((slide) => slide.id).join("|") || "empty",
  );
  const rootRef = useRef<HTMLElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prepareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pausedRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const primaryReadyRef = useRef(slides.length === 0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [primaryReady, setPrimaryReady] = useState(slides.length === 0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  // Mount only the active slide at SSR/initial hydration to protect Hero LCP.
  const [mountedIndexes, setMountedIndexes] = useState<ReadonlySet<number>>(
    () => new Set(slides.length > 0 ? [0] : []),
  );

  const slideCount = slides.length;

  const handlePrimaryReady = useCallback(() => {
    markHeroPrimaryReady();
    if (!primaryReadyRef.current) {
      primaryReadyRef.current = true;
      setPrimaryReady(true);
    }
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (prepareTimerRef.current !== null) {
      clearTimeout(prepareTimerRef.current);
      prepareTimerRef.current = null;
    }
  }, []);

  const mountSlideIndex = useCallback((index: number) => {
    setMountedIndexes((prev) => {
      if (prev.has(index)) return prev;
      const nextSet = new Set(prev);
      nextSet.add(index);
      return nextSet;
    });
  }, []);

  const startTimer = useCallback(() => {
    clearTimer();
    if (
      !primaryReadyRef.current ||
      pausedRef.current ||
      reducedMotionRef.current ||
      slideCount <= 1 ||
      prefersReducedMotion()
    ) {
      return;
    }
    timerRef.current = setInterval(() => {
      setActiveIndex((current) => {
        const next = heroSlideIndex(current, 1, slideCount);
        mountSlideIndex(next);
        return next;
      });
    }, HERO_AUTOPLAY_MS);
  }, [clearTimer, mountSlideIndex, slideCount]);

  const goTo = useCallback(
    (index: number) => {
      if (slideCount <= 0) return;
      const next = heroSlideIndex(index, 0, slideCount);
      mountSlideIndex(next);
      setActiveIndex(next);
      if (
        primaryReadyRef.current &&
        !pausedRef.current &&
        !reducedMotionRef.current
      ) {
        startTimer();
      }
    },
    [mountSlideIndex, slideCount, startTimer],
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
      setIsPaused(paused);
      if (paused) {
        clearTimer();
      } else if (primaryReadyRef.current && !reducedMotionRef.current) {
        startTimer();
      }
    },
    [clearTimer, startTimer],
  );

  useEffect(() => {
    const mobileQuery = window.matchMedia(
      `(max-width: ${HERO_MOBILE_MAX_WIDTH_PX}px)`,
    );
    const syncViewport = () => setIsMobileViewport(mobileQuery.matches);
    syncViewport();
    mobileQuery.addEventListener("change", syncViewport);
    return () => mobileQuery.removeEventListener("change", syncViewport);
  }, []);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      const matches = motionQuery.matches;
      reducedMotionRef.current = matches;
      setReducedMotion(matches);
      if (matches) {
        clearTimer();
      } else if (primaryReadyRef.current && !pausedRef.current) {
        startTimer();
      }
    };
    syncMotion();
    motionQuery.addEventListener("change", syncMotion);
    return () => {
      motionQuery.removeEventListener("change", syncMotion);
      clearTimer();
    };
  }, [clearTimer, primaryReady, startTimer]);

  useEffect(() => {
    if (slideCount === 0) {
      handlePrimaryReady();
    }
  }, [handlePrimaryReady, slideCount]);

  useEffect(() => {
    if (
      !primaryReady ||
      slideCount <= 1 ||
      isPaused ||
      reducedMotion ||
      prefersReducedMotion()
    ) {
      return;
    }
    const next = heroSlideIndex(activeIndex, 1, slideCount);
    if (mountedIndexes.has(next)) return;

    // Defer mounting the upcoming slide until shortly before the transition so
    // initial paint/LCP bandwidth goes exclusively to Slide 1.
    const delayMs = Math.max(HERO_AUTOPLAY_MS - 500, 1200);
    prepareTimerRef.current = setTimeout(() => {
      mountSlideIndex(next);
    }, delayMs);
    return () => {
      if (prepareTimerRef.current !== null) {
        clearTimeout(prepareTimerRef.current);
        prepareTimerRef.current = null;
      }
    };
  }, [
    activeIndex,
    isPaused,
    mountSlideIndex,
    mountedIndexes,
    primaryReady,
    reducedMotion,
    slideCount,
  ]);

  function onFocusWithinChange() {
    const root = rootRef.current;
    if (!root) return;
    const active = document.activeElement;
    updatePaused(active !== null && root.contains(active));
  }

  if (slideCount === 0) {
    return (
      <section
        data-hero-section="true"
        className="bg-brand-espresso text-brand-ivory relative isolate min-h-[78vh] overflow-hidden"
      >
        {children}
      </section>
    );
  }

  return (
    <section
      ref={rootRef}
      data-hero-section="true"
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
          const resolvedAlt =
            isMobileViewport && slide.mobileAlt?.trim()
              ? slide.mobileAlt.trim()
              : slide.alt;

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
                {slide.mobileAvifSrc ? (
                  <source
                    media={`(max-width: ${HERO_MOBILE_MAX_WIDTH_PX}px)`}
                    srcSet={slide.mobileAvifSrc}
                    type="image/avif"
                    width={1080}
                    height={1620}
                  />
                ) : null}
                <source
                  media={`(max-width: ${HERO_MOBILE_MAX_WIDTH_PX}px)`}
                  srcSet={slide.mobileSrc}
                  type="image/webp"
                  width={1080}
                  height={1620}
                />
                {slide.desktopAvifSrc ? (
                  <source
                    srcSet={slide.desktopAvifSrc}
                    type="image/avif"
                    width={1920}
                    height={1280}
                  />
                ) : null}
                {/* Raw img inside picture preserves art-direction sources. */}
                <img
                  ref={
                    index === 0
                      ? (node) => {
                          if (node?.complete) {
                            handlePrimaryReady();
                          }
                        }
                      : undefined
                  }
                  src={slide.desktopSrc}
                  alt={isActive ? resolvedAlt : ""}
                  width={1920}
                  height={1280}
                  sizes="100vw"
                  decoding={index === 0 ? "sync" : "async"}
                  fetchPriority={index === 0 ? "high" : "low"}
                  loading={index === 0 ? "eager" : "lazy"}
                  data-hero-primary-image={index === 0 ? "true" : undefined}
                  onLoad={index === 0 ? handlePrimaryReady : undefined}
                  onError={index === 0 ? handlePrimaryReady : undefined}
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
            className="pointer-events-auto flex items-center gap-1"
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
                  className="group/dot focus-visible:ring-brand-gold inline-flex min-h-6 min-w-6 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
                  onClick={() => goTo(index)}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "h-2.5 rounded-full transition-all",
                      selected
                        ? "bg-brand-ivory w-7 shadow-[0_1px_4px_rgba(48,37,31,0.5)]"
                        : "bg-brand-ivory/65 group-hover/dot:bg-brand-ivory/85 w-2.5 shadow-[0_1px_3px_rgba(48,37,31,0.45)]",
                    )}
                  />
                </button>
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
