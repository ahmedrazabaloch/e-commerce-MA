"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  REEL_SLIDES,
  reelHotIndexes,
  reelSlideIndex,
  type ReelSlide,
} from "@/modules/storefront/home/reels";

type ReelCarouselProps = {
  slides?: readonly ReelSlide[];
};

export function ReelCarousel({ slides = REEL_SLIDES }: ReelCarouselProps) {
  const labelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const hoverPausedRef = useRef(false);
  const focusPausedRef = useRef(false);
  const userPausedRef = useRef(false);
  /** Honors an explicit Play click even while focus remains inside the carousel. */
  const explicitPlayRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const activeIndexRef = useRef(0);
  const pointerStartXRef = useRef<number | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hotIndexes, setHotIndexes] = useState<ReadonlySet<number>>(() =>
    reelHotIndexes(0, slides.length),
  );

  const slideCount = slides.length;

  const syncPlayingFlag = useCallback(() => {
    const video = videoRefs.current[activeIndexRef.current];
    setIsPlaying(Boolean(video && !video.paused && !video.ended));
  }, []);

  const shouldAutoplay = useCallback(() => {
    if (reducedMotionRef.current) return false;
    if (userPausedRef.current) return false;
    if (hoverPausedRef.current) return false;
    if (explicitPlayRef.current) return true;
    return !focusPausedRef.current;
  }, []);

  const pauseAllExcept = useCallback((keepIndex: number | null) => {
    videoRefs.current.forEach((video, index) => {
      if (!video) return;
      if (keepIndex !== null && index === keepIndex) return;
      if (!video.paused) {
        video.pause();
      }
    });
  }, []);

  const playActive = useCallback(async () => {
    const index = activeIndexRef.current;
    const video = videoRefs.current[index];
    if (!video) {
      setIsPlaying(false);
      return;
    }

    pauseAllExcept(index);
    video.muted = true;

    if (!shouldAutoplay()) {
      if (!video.paused) video.pause();
      syncPlayingFlag();
      return;
    }

    try {
      await video.play();
    } catch {
      // Autoplay can be blocked; leave paused and expose play control.
    }
    syncPlayingFlag();
  }, [pauseAllExcept, shouldAutoplay, syncPlayingFlag]);

  const goTo = useCallback(
    (index: number, options?: { resetUserPause?: boolean }) => {
      if (slideCount <= 0) return;
      const next = reelSlideIndex(index, 0, slideCount);
      if (options?.resetUserPause) {
        userPausedRef.current = false;
        explicitPlayRef.current = false;
      }
      activeIndexRef.current = next;
      setHotIndexes(reelHotIndexes(next, slideCount));
      setActiveIndex(next);

      const card = trackRef.current?.querySelector<HTMLElement>(
        `[data-reel-index="${next}"]`,
      );
      card?.scrollIntoView({
        behavior: reducedMotionRef.current ? "auto" : "smooth",
        inline: "center",
        block: "nearest",
      });
    },
    [slideCount],
  );

  const goDelta = useCallback(
    (delta: number) => {
      goTo(reelSlideIndex(activeIndexRef.current, delta, slideCount), {
        resetUserPause: true,
      });
    },
    [goTo, slideCount],
  );

  const togglePlayPause = useCallback(() => {
    const video = videoRefs.current[activeIndexRef.current];
    if (!video) return;

    if (video.paused || video.ended) {
      userPausedRef.current = false;
      explicitPlayRef.current = true;
      void playActive();
      return;
    }

    userPausedRef.current = true;
    explicitPlayRef.current = false;
    video.pause();
    syncPlayingFlag();
  }, [playActive, syncPlayingFlag]);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      const matches = motionQuery.matches;
      reducedMotionRef.current = matches;
      setReducedMotion(matches);
      if (matches) {
        pauseAllExcept(null);
        syncPlayingFlag();
      } else {
        void playActive();
      }
    };
    syncMotion();
    motionQuery.addEventListener("change", syncMotion);
    return () => motionQuery.removeEventListener("change", syncMotion);
  }, [pauseAllExcept, playActive, syncPlayingFlag]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
    setHotIndexes(reelHotIndexes(activeIndex, slideCount));
    void playActive();
  }, [activeIndex, playActive, slideCount]);

  useEffect(() => {
    // Detach distant media to free decoders without thrashing neighbors.
    videoRefs.current.forEach((video, index) => {
      if (!video) return;
      if (hotIndexes.has(index)) return;
      if (!video.paused) video.pause();
      if (video.getAttribute("src")) {
        video.removeAttribute("src");
        video.load();
      }
    });
  }, [hotIndexes]);

  function updateFocusPause() {
    const root = rootRef.current;
    if (!root) return;
    const active = document.activeElement;
    focusPausedRef.current = active !== null && root.contains(active);
    void playActive();
  }

  function onActiveCardPointerEnter() {
    hoverPausedRef.current = true;
    explicitPlayRef.current = false;
    const video = videoRefs.current[activeIndexRef.current];
    video?.pause();
    syncPlayingFlag();
  }

  function onActiveCardPointerLeave() {
    hoverPausedRef.current = false;
    void playActive();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goDelta(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goDelta(1);
    } else if (event.key === " " || event.key === "Enter") {
      const target = event.target as HTMLElement | null;
      if (target?.closest("button")) return;
      event.preventDefault();
      togglePlayPause();
    }
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
    pointerStartXRef.current = event.clientX;
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerStartXRef.current === null) return;
    const delta = event.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    if (Math.abs(delta) < 48) return;
    goDelta(delta < 0 ? 1 : -1);
  }

  if (slideCount === 0) {
    return null;
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      aria-roledescription="carousel"
      aria-labelledby={labelId}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onFocusCapture={updateFocusPause}
      onBlurCapture={() => {
        requestAnimationFrame(updateFocusPause);
      }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        pointerStartXRef.current = null;
      }}
    >
      <p id={labelId} className="sr-only">
        Atelier reels video carousel
      </p>

      <div
        ref={trackRef}
        className="flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto pb-3 [-ms-overflow-style:none] md:gap-5 [&::-webkit-scrollbar]:hidden"
        aria-live="polite"
        aria-atomic="true"
      >
        {slides.map((slide, index) => {
          const isActive = index === activeIndex;
          const attachSrc = hotIndexes.has(index);
          return (
            <article
              key={slide.id}
              data-reel-index={index}
              className={cn(
                "bg-brand-espresso relative aspect-[9/16] w-[min(78vw,20rem)] shrink-0 snap-center overflow-hidden md:w-[min(32vw,16.5rem)] lg:w-[min(22vw,15.5rem)]",
                isActive
                  ? "ring-brand-gold/70 ring-2 ring-offset-2 ring-offset-[var(--brand-ivory)]"
                  : "opacity-80",
                reducedMotion
                  ? ""
                  : "transition-[opacity,box-shadow] duration-500",
              )}
              aria-current={isActive ? "true" : undefined}
              onMouseEnter={() => {
                if (isActive) onActiveCardPointerEnter();
              }}
              onMouseLeave={() => {
                if (isActive) onActiveCardPointerLeave();
              }}
            >
              <video
                ref={(node) => {
                  videoRefs.current[index] = node;
                }}
                className="absolute inset-0 size-full object-cover"
                muted
                playsInline
                preload={attachSrc ? "metadata" : "none"}
                src={attachSrc ? slide.src : undefined}
                aria-label={slide.label}
                onLoadedData={() => {
                  if (index === activeIndexRef.current) {
                    void playActive();
                  }
                }}
                onEnded={() => {
                  if (index !== activeIndexRef.current) return;
                  explicitPlayRef.current = false;
                  syncPlayingFlag();
                  if (!shouldAutoplay()) return;
                  goDelta(1);
                }}
                onPlay={syncPlayingFlag}
                onPause={syncPlayingFlag}
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[color:var(--brand-espresso)]/45 via-transparent to-transparent"
                aria-hidden
              />
              <p className="text-brand-ivory/90 absolute right-3 bottom-3 left-3 text-[0.65rem] tracking-[0.22em] uppercase">
                {String(index + 1).padStart(2, "0")} /{" "}
                {String(slideCount).padStart(2, "0")}
              </p>
            </article>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="border-brand-espresso/25 text-brand-espresso hover:bg-brand-espresso/5 focus-visible:ring-brand-gold inline-flex size-10 items-center justify-center border transition-colors focus-visible:ring-2 focus-visible:outline-none"
            aria-label="Previous reel"
            onClick={() => goDelta(-1)}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className="border-brand-espresso/25 text-brand-espresso hover:bg-brand-espresso/5 focus-visible:ring-brand-gold inline-flex size-10 items-center justify-center border transition-colors focus-visible:ring-2 focus-visible:outline-none"
            aria-label="Next reel"
            onClick={() => goDelta(1)}
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className="border-brand-espresso/25 text-brand-espresso hover:bg-brand-espresso/5 focus-visible:ring-brand-gold inline-flex size-10 items-center justify-center border transition-colors focus-visible:ring-2 focus-visible:outline-none"
            aria-label={isPlaying ? "Pause reel" : "Play reel"}
            onClick={togglePlayPause}
          >
            {isPlaying ? (
              <Pause className="size-4" aria-hidden />
            ) : (
              <Play className="size-4" aria-hidden />
            )}
          </button>
        </div>

        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Reel slides"
        >
          {slides.map((slide, index) => {
            const selected = index === activeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-label={`Show ${slide.label}`}
                className={cn(
                  "focus-visible:ring-brand-gold h-2.5 rounded-full transition-all focus-visible:ring-2 focus-visible:outline-none",
                  selected
                    ? "bg-brand-espresso w-7"
                    : "bg-brand-espresso/35 hover:bg-brand-espresso/55 w-2.5",
                )}
                onClick={() => goTo(index, { resetUserPause: true })}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
