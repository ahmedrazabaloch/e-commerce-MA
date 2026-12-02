"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { cn, deterministicDomId } from "@/lib/utils";
import {
  REEL_AUTOPLAY_MS,
  REEL_SLIDES,
  reelSlideIndex,
  type ReelSlide,
} from "@/modules/storefront/home/reels";

type ReelCarouselProps = {
  slides?: readonly ReelSlide[];
};

function bindMutedVideo(node: HTMLVideoElement | null): void {
  if (!node) return;
  // Sync DOM muted flags via ref rather than JSX attribute to prevent
  // React 19 SSR/client hydration mismatches on HTMLVideoElement.muted.
  node.defaultMuted = true;
  node.muted = true;
}

export function ReelCarousel({ slides = REEL_SLIDES }: ReelCarouselProps) {
  const slideSeed = slides.map((slide) => slide.id).join("|") || "empty";
  const labelId = deterministicDomId("reel-carousel-label", slideSeed);
  const dialogTitleId = deterministicDomId("reel-lightbox-title", slideSeed);
  const rootRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef<Array<HTMLVideoElement | null>>([]);
  const lightboxVideoRef = useRef<HTMLVideoElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const syncRafRef = useRef<number | null>(null);

  const hoverMotionPausedRef = useRef(false);
  const focusMotionPausedRef = useRef(false);
  const userPausedRef = useRef(false);
  /** Explicit Play under prefers-reduced-motion (autoplay stays off). */
  const manualPlaybackRef = useRef(false);
  const reducedMotionRef = useRef(false);
  // Start inactive on SSR/initial paint so MP4 videos never download eagerly before scroll.
  const sectionVisibleRef = useRef(false);
  const tabVisibleRef = useRef(true);
  const activeIndexRef = useRef(0);
  const lightboxIndexRef = useRef<number | null>(null);
  const pointerStartXRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const dialogPanelRef = useRef<HTMLDivElement | null>(null);

  const [activeIndex, setActiveIndex] = useState(0);
  const [activated, setActivated] = useState(false);
  const [attachedIndexes, setAttachedIndexes] = useState<ReadonlySet<number>>(
    () => new Set(),
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const slideCount = slides.length;

  const attachIndexes = useCallback(
    (indexes: number[]) => {
      if (slideCount <= 0) return;
      setAttachedIndexes((prev) => {
        let changed = false;
        const next = new Set(prev);
        for (const raw of indexes) {
          const normalized = reelSlideIndex(raw, 0, slideCount);
          if (!next.has(normalized)) {
            next.add(normalized);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [slideCount],
  );

  const attachWindowAround = useCallback(
    (centerIndex: number) => {
      if (slideCount <= 0) return;
      attachIndexes([
        centerIndex,
        reelSlideIndex(centerIndex, 1, slideCount),
        reelSlideIndex(centerIndex, -1, slideCount),
      ]);
    },
    [attachIndexes, slideCount],
  );

  const syncPlayingFlag = useCallback(() => {
    const stripPlaying = videoRefs.current.some(
      (video) => video !== null && !video.paused && !video.ended,
    );
    const lightboxPlaying = Boolean(
      lightboxVideoRef.current &&
      !lightboxVideoRef.current.paused &&
      !lightboxVideoRef.current.ended,
    );
    setIsPlaying(stripPlaying || lightboxPlaying);
  }, []);

  const videosEligible = useCallback(() => {
    if (userPausedRef.current) return false;
    if (!sectionVisibleRef.current) return false;
    if (!tabVisibleRef.current) return false;
    // Reduced-motion: no automatic playback unless the user pressed Play.
    if (reducedMotionRef.current && !manualPlaybackRef.current) return false;
    return true;
  }, []);

  const motionEligible = useCallback(() => {
    if (reducedMotionRef.current) return false;
    if (userPausedRef.current) return false;
    if (!sectionVisibleRef.current) return false;
    if (!tabVisibleRef.current) return false;
    if (hoverMotionPausedRef.current) return false;
    if (focusMotionPausedRef.current) return false;
    if (lightboxIndexRef.current !== null) return false;
    if (slideCount <= 1) return false;
    return true;
  }, [slideCount]);

  const stopLightboxSync = useCallback(() => {
    if (syncRafRef.current !== null) {
      cancelAnimationFrame(syncRafRef.current);
      syncRafRef.current = null;
    }
  }, []);

  const pauseAllVideos = useCallback(() => {
    stopLightboxSync();
    videoRefs.current.forEach((video) => {
      if (video && !video.paused) {
        video.pause();
      }
    });
    const lightboxVideo = lightboxVideoRef.current;
    if (lightboxVideo && !lightboxVideo.paused) {
      lightboxVideo.pause();
    }
    syncPlayingFlag();
  }, [stopLightboxSync, syncPlayingFlag]);

  const playAllEligibleVideos = useCallback(async () => {
    if (!videosEligible()) {
      pauseAllVideos();
      return;
    }

    const lightboxOpenIndex = lightboxIndexRef.current;
    const plays = videoRefs.current.map(async (video, index) => {
      if (!video) return;
      // Selected strip clip yields to the lightbox element while open.
      if (lightboxOpenIndex !== null && index === lightboxOpenIndex) {
        if (!video.paused) video.pause();
        return;
      }
      video.muted = true;
      try {
        await video.play();
      } catch {
        // Autoplay can be blocked; leave paused and expose showcase play control.
      }
    });
    await Promise.all(plays);

    const lightboxVideo = lightboxVideoRef.current;
    if (lightboxOpenIndex !== null && lightboxVideo) {
      lightboxVideo.muted = true;
      try {
        await lightboxVideo.play();
      } catch {
        /* showcase Play remains available */
      }
    }

    syncPlayingFlag();
  }, [pauseAllVideos, syncPlayingFlag, videosEligible]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const goTo = useCallback(
    (index: number) => {
      if (slideCount <= 0) return;
      const next = reelSlideIndex(index, 0, slideCount);
      setActivated(true);
      attachWindowAround(next);
      activeIndexRef.current = next;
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
    [attachWindowAround, slideCount],
  );

  const goDelta = useCallback(
    (delta: number) => {
      goTo(reelSlideIndex(activeIndexRef.current, delta, slideCount));
    },
    [goTo, slideCount],
  );

  const startTimer = useCallback(() => {
    clearTimer();
    if (!motionEligible()) return;
    timerRef.current = setInterval(() => {
      if (!motionEligible()) {
        clearTimer();
        return;
      }
      goTo(reelSlideIndex(activeIndexRef.current, 1, slideCount));
    }, REEL_AUTOPLAY_MS);
  }, [clearTimer, goTo, motionEligible, slideCount]);

  const refreshMotionAndPlayback = useCallback(() => {
    if (videosEligible()) {
      void playAllEligibleVideos();
    } else {
      pauseAllVideos();
    }

    if (motionEligible()) {
      startTimer();
    } else {
      clearTimer();
    }
  }, [
    clearTimer,
    motionEligible,
    pauseAllVideos,
    playAllEligibleVideos,
    startTimer,
    videosEligible,
  ]);

  const togglePlayPause = useCallback(() => {
    if (userPausedRef.current || !isPlaying) {
      userPausedRef.current = false;
      sectionVisibleRef.current = true;
      setActivated(true);
      attachWindowAround(activeIndexRef.current);
      if (reducedMotionRef.current) {
        manualPlaybackRef.current = true;
      }
      void playAllEligibleVideos();
      // Motion stays off under reduced-motion even after manual play.
      if (motionEligible()) {
        startTimer();
      } else {
        clearTimer();
      }
      return;
    }

    userPausedRef.current = true;
    manualPlaybackRef.current = false;
    clearTimer();
    pauseAllVideos();
  }, [
    attachWindowAround,
    clearTimer,
    isPlaying,
    motionEligible,
    pauseAllVideos,
    playAllEligibleVideos,
    startTimer,
  ]);

  const openLightbox = useCallback(
    (index: number) => {
      const trigger = document.activeElement;
      if (trigger instanceof HTMLElement) {
        restoreFocusRef.current = trigger;
      }
      setActivated(true);
      attachWindowAround(index);
      lightboxIndexRef.current = index;
      setLightboxIndex(index);
    },
    [attachWindowAround],
  );

  const closeLightbox = useCallback(() => {
    lightboxIndexRef.current = null;
    setLightboxIndex(null);
  }, []);

  const lightboxGoDelta = useCallback(
    (delta: number) => {
      const current = lightboxIndexRef.current ?? activeIndexRef.current;
      const next = reelSlideIndex(current, delta, slideCount);
      goTo(next);
      lightboxIndexRef.current = next;
      setLightboxIndex(next);
    },
    [goTo, slideCount],
  );

  function getLightboxFocusable(): HTMLElement[] {
    const panel = dialogPanelRef.current;
    if (!panel) return [];
    return [
      ...panel.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], video[controls], [tabindex]:not([tabindex="-1"])',
      ),
    ].filter((el) => {
      if (el.getAttribute("aria-hidden") === "true") return false;
      if (el.tabIndex < 0) return false;
      return true;
    });
  }

  // Continuous playback-time sync while lightbox is open (lightbox is master).
  useEffect(() => {
    stopLightboxSync();

    if (lightboxIndex === null) {
      refreshMotionAndPlayback();
      const restore = restoreFocusRef.current;
      restoreFocusRef.current = null;
      restore?.focus();
      return;
    }

    clearTimer();
    const source = videoRefs.current[lightboxIndex] ?? null;
    const lightboxVideo = lightboxVideoRef.current;
    const slide = slides[lightboxIndex];
    if (!lightboxVideo || !slide) return;

    const sourceForSync = source;
    const lightboxForSync = lightboxVideo;
    const transferTime = source?.currentTime ?? 0;
    if (lightboxVideo.getAttribute("src") !== slide.src) {
      lightboxVideo.src = slide.src;
    }
    const applyAndPlay = () => {
      try {
        lightboxVideo.currentTime = transferTime;
      } catch {
        /* ignore seek before ready */
      }
      lightboxVideo.muted = true;
      if (source && !source.paused) {
        source.pause();
      }
      void lightboxVideo.play().catch(() => {
        /* showcase Play remains available */
      });
      syncPlayingFlag();
    };

    if (lightboxVideo.readyState >= 1) {
      applyAndPlay();
    } else {
      lightboxVideo.addEventListener("loadedmetadata", applyAndPlay, {
        once: true,
      });
      lightboxVideo.load();
    }

    const tick = () => {
      if (sourceForSync && lightboxForSync && !lightboxForSync.paused) {
        if (
          Math.abs(sourceForSync.currentTime - lightboxForSync.currentTime) >
          0.25
        ) {
          try {
            sourceForSync.currentTime = lightboxForSync.currentTime;
          } catch {
            /* ignore */
          }
        }
      }
      syncRafRef.current = requestAnimationFrame(tick);
    };
    syncRafRef.current = requestAnimationFrame(tick);

    closeButtonRef.current?.focus();

    return () => {
      stopLightboxSync();
      if (sourceForSync) {
        try {
          sourceForSync.currentTime = lightboxForSync.currentTime;
        } catch {
          /* ignore */
        }
      }
      lightboxForSync.pause();
    };
  }, [
    clearTimer,
    lightboxIndex,
    refreshMotionAndPlayback,
    slides,
    stopLightboxSync,
    syncPlayingFlag,
  ]);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      const matches = motionQuery.matches;
      reducedMotionRef.current = matches;
      setReducedMotion(matches);
      if (matches) {
        // Entering reduced-motion clears auto intent; Play must be pressed again.
        manualPlaybackRef.current = false;
      }
      refreshMotionAndPlayback();
    };
    syncMotion();
    motionQuery.addEventListener("change", syncMotion);
    return () => {
      motionQuery.removeEventListener("change", syncMotion);
      clearTimer();
      stopLightboxSync();
    };
  }, [clearTimer, refreshMotionAndPlayback, stopLightboxSync]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") {
      sectionVisibleRef.current = false;
      refreshMotionAndPlayback();
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          setActivated(true);
          attachWindowAround(activeIndexRef.current);
        }
        sectionVisibleRef.current = Boolean(
          entry?.isIntersecting && (entry.intersectionRatio ?? 0) >= 0.25,
        );
        refreshMotionAndPlayback();
      },
      { rootMargin: "200px 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, [attachWindowAround, refreshMotionAndPlayback]);

  useEffect(() => {
    if (!activated) return;
    const track = trackRef.current;
    if (!track || typeof IntersectionObserver === "undefined") return;

    const cardObserver = new IntersectionObserver(
      (entries) => {
        const visibleIndexes: number[] = [];
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const idx = Number((entry.target as HTMLElement).dataset.reelIndex);
          if (Number.isInteger(idx)) {
            visibleIndexes.push(idx);
          }
        }
        if (visibleIndexes.length > 0) {
          attachIndexes(visibleIndexes);
        }
      },
      { root: track, rootMargin: "0px 120px", threshold: 0.05 },
    );

    const cards = track.querySelectorAll<HTMLElement>("[data-reel-index]");
    cards.forEach((card) => cardObserver.observe(card));
    return () => cardObserver.disconnect();
  }, [activated, attachIndexes, slideCount]);

  useEffect(() => {
    const onVisibility = () => {
      tabVisibleRef.current = document.visibilityState === "visible";
      refreshMotionAndPlayback();
    };
    tabVisibleRef.current = document.visibilityState === "visible";
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [refreshMotionAndPlayback]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    if (lightboxIndex === null) return;

    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeLightbox();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = getLightboxFocusable();
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialogPanelRef.current?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialogPanelRef.current?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }

    function onFocusIn(event: FocusEvent) {
      const panel = dialogPanelRef.current;
      const target = event.target;
      if (!panel || !(target instanceof Node)) return;
      if (panel.contains(target)) return;
      const focusable = getLightboxFocusable();
      const restore = focusable[0] ?? closeButtonRef.current;
      restore?.focus();
      // Defer so we win over competing programmatic focus on background controls.
      requestAnimationFrame(() => {
        if (!dialogPanelRef.current) return;
        if (dialogPanelRef.current.contains(document.activeElement)) return;
        restore?.focus();
      });
    }

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focusin", onFocusIn, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
    };
  }, [closeLightbox, lightboxIndex]);

  function updateFocusMotionPause() {
    const root = rootRef.current;
    if (!root) return;
    const active = document.activeElement;
    focusMotionPausedRef.current = active !== null && root.contains(active);
    if (motionEligible()) {
      startTimer();
    } else {
      clearTimer();
    }
  }

  function onCarouselPointerEnter() {
    hoverMotionPausedRef.current = true;
    clearTimer();
  }

  function onCarouselPointerLeave() {
    hoverMotionPausedRef.current = false;
    setHoveredIndex(null);
    if (motionEligible()) {
      startTimer();
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (lightboxIndexRef.current !== null) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goDelta(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goDelta(1);
    } else if (event.key === " " || event.key === "Enter") {
      const target = event.target as HTMLElement | null;
      if (target?.closest("button")) return;
      if (target?.closest("[data-reel-open]")) return;
      event.preventDefault();
      togglePlayPause();
    }
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "touch" && event.pointerType !== "pen") return;
    pointerStartXRef.current = event.clientX;
    suppressClickRef.current = false;
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (pointerStartXRef.current === null) return;
    const delta = event.clientX - pointerStartXRef.current;
    pointerStartXRef.current = null;
    if (Math.abs(delta) < 48) return;
    suppressClickRef.current = true;
    goDelta(delta < 0 ? 1 : -1);
  }

  function onCardActivate(index: number) {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    openLightbox(index);
  }

  if (slideCount === 0) {
    return null;
  }

  const lightboxSlide =
    lightboxIndex !== null ? slides[lightboxIndex] : undefined;

  return (
    <div
      ref={rootRef}
      className="relative"
      aria-roledescription="carousel"
      aria-labelledby={labelId}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onFocusCapture={updateFocusMotionPause}
      onBlurCapture={() => {
        requestAnimationFrame(updateFocusMotionPause);
      }}
      onMouseEnter={onCarouselPointerEnter}
      onMouseLeave={onCarouselPointerLeave}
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
        inert={lightboxIndex !== null ? true : undefined}
        className="flex snap-x snap-mandatory [scrollbar-width:none] gap-4 overflow-x-auto pb-3 [-ms-overflow-style:none] md:gap-5 [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, index) => {
          const isActive = index === activeIndex;
          const isHovered = hoveredIndex === index;
          const isAttached = attachedIndexes.has(index);
          return (
            <article
              key={slide.id}
              data-reel-index={index}
              className={cn(
                "bg-brand-espresso relative aspect-[9/16] w-[min(78vw,20rem)] shrink-0 snap-center overflow-hidden md:w-[min(32vw,16.5rem)] lg:w-[min(22vw,15.5rem)]",
                !reducedMotion && "transition-transform duration-300 ease-out",
                !reducedMotion && isHovered && "z-10 scale-[1.02]",
                reducedMotion && "transition-none",
              )}
              aria-current={isActive ? "true" : undefined}
              onMouseEnter={() => {
                setHoveredIndex(index);
                if (activated) {
                  attachIndexes([index]);
                }
              }}
              onMouseLeave={() =>
                setHoveredIndex((current) =>
                  current === index ? null : current,
                )
              }
            >
              {isAttached ? (
                <video
                  ref={(node) => {
                    bindMutedVideo(node);
                    videoRefs.current[index] = node;
                  }}
                  className="absolute inset-0 size-full object-cover"
                  playsInline
                  loop
                  preload="metadata"
                  src={slide.src}
                  aria-label={slide.label}
                  onLoadedData={() => {
                    if (videosEligible()) {
                      void playAllEligibleVideos();
                    }
                  }}
                  onError={(event) => {
                    const video = event.currentTarget;
                    if (!video.error || video.dataset.reelRetry === "1") return;
                    video.dataset.reelRetry = "1";
                    video.load();
                    if (videosEligible()) {
                      void video.play().catch(() => {
                        /* expose showcase Play control */
                      });
                    }
                  }}
                  onPlay={syncPlayingFlag}
                  onPause={syncPlayingFlag}
                />
              ) : (
                <div
                  className="from-brand-espresso via-brand-espresso/95 to-brand-champagne/10 absolute inset-0 flex items-center justify-center bg-gradient-to-br"
                  aria-hidden
                >
                  <span className="border-brand-gold/40 bg-brand-espresso/60 text-brand-gold inline-flex size-11 items-center justify-center rounded-full border">
                    <Play className="ml-0.5 size-4" />
                  </span>
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[color:var(--brand-espresso)]/45 via-transparent to-transparent"
                aria-hidden
              />
              <p className="text-brand-ivory/90 pointer-events-none absolute right-3 bottom-3 left-3 z-[1] text-[0.65rem] tracking-[0.22em] uppercase">
                {String(index + 1).padStart(2, "0")} /{" "}
                {String(slideCount).padStart(2, "0")}
              </p>
              <button
                type="button"
                data-reel-open
                className="absolute inset-0 z-[2] cursor-pointer"
                aria-label={`Open ${slide.label} in lightbox`}
                onClick={() => onCardActivate(index)}
              />
            </article>
          );
        })}
      </div>

      <div
        className="mt-6 flex flex-wrap items-center justify-between gap-4"
        inert={lightboxIndex !== null ? true : undefined}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="border-brand-espresso/25 text-brand-espresso hover:bg-brand-espresso/5 focus-visible:ring-brand-gold inline-flex size-10 items-center justify-center border transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none"
            aria-label="Previous reel"
            onClick={() => goDelta(-1)}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className="border-brand-espresso/25 text-brand-espresso hover:bg-brand-espresso/5 focus-visible:ring-brand-gold inline-flex size-10 items-center justify-center border transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none"
            aria-label="Next reel"
            onClick={() => goDelta(1)}
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className="border-brand-espresso/25 text-brand-espresso hover:bg-brand-espresso/5 focus-visible:ring-brand-gold inline-flex size-10 items-center justify-center border transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none"
            aria-label={
              isPlaying ? "Pause reel showcase" : "Play reel showcase"
            }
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
          className="flex flex-wrap items-center gap-1"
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
                className="group/dot focus-visible:ring-brand-gold inline-flex min-h-6 min-w-6 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none"
                onClick={() => goTo(index)}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-2.5 rounded-full transition-[width,background-color] duration-200 ease-out motion-reduce:transition-none",
                    selected
                      ? "bg-brand-espresso w-7"
                      : "bg-brand-espresso/45 group-hover/dot:bg-brand-espresso/65 w-2.5",
                  )}
                />
              </button>
            );
          })}
        </div>
      </div>

      <div
        className={cn(
          "fixed inset-0 z-50",
          lightboxIndex === null ? "pointer-events-none invisible" : "visible",
        )}
        id="reel-lightbox-dialog"
        aria-hidden={lightboxIndex === null}
      >
        {/* Backdrop is mouse-only so it does not pollute the Tab cycle. */}
        <button
          type="button"
          tabIndex={-1}
          className="absolute inset-0 bg-stone-950/70"
          aria-label="Close reel lightbox"
          onClick={closeLightbox}
        />
        <div
          ref={dialogPanelRef}
          role="dialog"
          aria-modal={lightboxIndex !== null}
          aria-labelledby={dialogTitleId}
          className="relative mx-auto flex h-full max-w-3xl flex-col items-center justify-center px-4 py-10"
        >
          <p id={dialogTitleId} className="sr-only">
            {lightboxSlide?.label ?? "Reel preview"}
          </p>
          <button
            ref={closeButtonRef}
            type="button"
            tabIndex={lightboxIndex === null ? -1 : 0}
            className="text-brand-ivory hover:bg-brand-ivory/10 focus-visible:ring-brand-gold absolute top-4 right-4 z-10 inline-flex size-10 items-center justify-center border border-white/30 backdrop-blur-sm transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none"
            aria-label="Close reel lightbox"
            onClick={closeLightbox}
          >
            <X className="size-5" aria-hidden />
          </button>
          <div className="bg-brand-espresso flex aspect-[9/16] max-h-[min(85vh,48rem)] w-full max-w-md items-center justify-center overflow-hidden">
            <video
              ref={(node) => {
                bindMutedVideo(node);
                lightboxVideoRef.current = node;
              }}
              className="size-full max-h-[min(85vh,48rem)] object-contain"
              playsInline
              loop
              preload="metadata"
              tabIndex={-1}
              aria-label={lightboxSlide?.label ?? "Reel preview"}
              onPlay={syncPlayingFlag}
              onPause={syncPlayingFlag}
            />
          </div>
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              tabIndex={lightboxIndex === null ? -1 : 0}
              className="text-brand-ivory hover:bg-brand-ivory/10 focus-visible:ring-brand-gold inline-flex size-10 items-center justify-center border border-white/30 backdrop-blur-sm transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none"
              aria-label="Previous reel"
              onClick={() => lightboxGoDelta(-1)}
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              tabIndex={lightboxIndex === null ? -1 : 0}
              className="text-brand-ivory hover:bg-brand-ivory/10 focus-visible:ring-brand-gold inline-flex size-10 items-center justify-center border border-white/30 backdrop-blur-sm transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none"
              aria-label="Next reel"
              onClick={() => lightboxGoDelta(1)}
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
