"use client";

import { useEffect, useState } from "react";
import { BrandLogoSources } from "@/components/storefront/brand-logo-sources";
import { cn } from "@/lib/utils";

type LoaderPhase = "active" | "exiting" | "dismissed";

const FADE_DURATION_MS = 220;
const CRITICAL_FAILSAFE_TIMEOUT_MS = 4500;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function awaitDocumentFontsReady(): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } })
    .fonts;
  if (!fonts?.ready) return Promise.resolve();
  return fonts.ready.then(
    () => undefined,
    () => undefined,
  );
}

function waitForPrimaryHeroReady(): {
  promise: Promise<void>;
  cleanup: () => void;
} {
  let cleanups: Array<() => void> = [];

  const cleanup = () => {
    cleanups.forEach((fn) => fn());
    cleanups = [];
  };

  if (typeof window === "undefined" || typeof document === "undefined") {
    return { promise: Promise.resolve(), cleanup };
  }

  const heroReadyFlag = (window as Window & { __maHeroPrimaryReady?: boolean })
    .__maHeroPrimaryReady;
  if (heroReadyFlag) {
    return { promise: Promise.resolve(), cleanup };
  }

  const primaryImg = document.querySelector<HTMLImageElement>(
    'img[data-hero-primary-image="true"]',
  );
  const heroSection = document.querySelector('[data-hero-section="true"]');

  // Subpages without a Hero section only need fonts + initial mount.
  if (!primaryImg && !heroSection) {
    return { promise: Promise.resolve(), cleanup };
  }

  if (primaryImg && primaryImg.complete) {
    if (typeof primaryImg.decode === "function") {
      return {
        promise: primaryImg.decode().catch(() => undefined),
        cleanup,
      };
    }
    return { promise: Promise.resolve(), cleanup };
  }

  const promise = new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const onCustomReady = () => finish();
    window.addEventListener("ma:hero-primary-ready", onCustomReady, {
      once: true,
    });
    cleanups.push(() =>
      window.removeEventListener("ma:hero-primary-ready", onCustomReady),
    );

    if (primaryImg) {
      const onImgReady = () => {
        if (typeof primaryImg.decode === "function") {
          void primaryImg
            .decode()
            .catch(() => undefined)
            .finally(finish);
        } else {
          finish();
        }
      };
      primaryImg.addEventListener("load", onImgReady, { once: true });
      primaryImg.addEventListener("error", finish, { once: true });
      cleanups.push(() => {
        primaryImg.removeEventListener("load", onImgReady);
        primaryImg.removeEventListener("error", finish);
      });
    }
  });

  return { promise, cleanup };
}

/**
 * Full-screen branded storefront opening loader.
 * Waits exclusively for critical above-the-fold readiness (active Hero slide +
 * web fonts) with zero artificial minimum delay, then fades out cleanly once.
 */
export function OpeningLoader() {
  const [phase, setPhase] = useState<LoaderPhase>("active");

  useEffect(() => {
    let cancelled = false;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    let failsafeTimer: ReturnType<typeof setTimeout> | null = null;

    const { promise: heroPromise, cleanup: cleanupHeroListeners } =
      waitForPrimaryHeroReady();

    const triggerDismiss = () => {
      if (cancelled) return;
      if (failsafeTimer !== null) {
        clearTimeout(failsafeTimer);
        failsafeTimer = null;
      }
      cleanupHeroListeners();

      if (prefersReducedMotion()) {
        setPhase("dismissed");
        return;
      }

      setPhase("exiting");
      fadeTimer = setTimeout(() => {
        if (!cancelled) {
          setPhase("dismissed");
        }
      }, FADE_DURATION_MS);
    };

    failsafeTimer = setTimeout(triggerDismiss, CRITICAL_FAILSAFE_TIMEOUT_MS);

    void Promise.all([awaitDocumentFontsReady(), heroPromise]).then(
      triggerDismiss,
    );

    return () => {
      cancelled = true;
      if (fadeTimer !== null) clearTimeout(fadeTimer);
      if (failsafeTimer !== null) clearTimeout(failsafeTimer);
      cleanupHeroListeners();
    };
  }, []);

  if (phase === "dismissed") {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Mehmooda Aftab"
      data-opening-loader={phase}
      className={cn(
        "text-brand-espresso fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[radial-gradient(circle_at_top,_var(--brand-champagne)_0%,_var(--brand-ivory)_62%)] px-6 transition-opacity duration-200 ease-out motion-reduce:transition-none",
        phase === "exiting" ? "pointer-events-none opacity-0" : "opacity-100",
      )}
    >
      <div className="flex flex-col items-center text-center">
        <picture>
          <BrandLogoSources />
          <img
            src="/brand/logo-lockup.png"
            alt=""
            aria-hidden="true"
            width={1407}
            height={1547}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            className="h-20 w-auto md:h-24"
          />
        </picture>

        <p className="text-brand-espresso mt-4 text-xs font-medium tracking-[0.42em] uppercase md:text-[0.8125rem]">
          Mehmooda Aftab
        </p>

        <div
          className="bg-brand-espresso/12 relative mt-5 h-px w-36 overflow-hidden rounded-full"
          aria-hidden="true"
        >
          <div className="ma-loader-sheen bg-brand-gold h-full w-1/2" />
        </div>
      </div>
    </div>
  );
}
