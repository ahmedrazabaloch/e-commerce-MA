// @vitest-environment jsdom
import { act } from "react";
import { renderToString } from "react-dom/server";
import { createRoot, hydrateRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OpeningLoader } from "@/components/storefront/opening-loader";

function mockMatchMedia(reducedMotion = false) {
  return vi.fn().mockImplementation((query: string) => ({
    matches: reducedMotion && query.includes("prefers-reduced-motion"),
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
}

describe("OpeningLoader", () => {
  const reactEnv = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  let previousActEnv: boolean | undefined;
  let previousMatchMedia: typeof window.matchMedia;

  beforeEach(() => {
    previousActEnv = reactEnv.IS_REACT_ACT_ENVIRONMENT;
    reactEnv.IS_REACT_ACT_ENVIRONMENT = true;
    previousMatchMedia = window.matchMedia;
    window.matchMedia = mockMatchMedia(false);
    vi.useFakeTimers();
    delete (window as Window & { __maHeroPrimaryReady?: boolean })
      .__maHeroPrimaryReady;
  });

  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = previousMatchMedia;
    reactEnv.IS_REACT_ACT_ENVIRONMENT = previousActEnv;
    delete (window as Window & { __maHeroPrimaryReady?: boolean })
      .__maHeroPrimaryReady;
  });

  it("renders immediately on SSR with brand lockup, gold indicator, and hydrates cleanly", async () => {
    const html = renderToString(<OpeningLoader />);
    expect(html).toContain("Mehmooda Aftab");
    expect(html).toContain("/brand/logo-lockup.avif");
    expect(html).toContain("/brand/logo-lockup.webp");
    expect(html).toContain("/brand/logo-lockup.png");
    expect(html).toContain("ma-loader-sheen");
    expect(html).toContain("bg-brand-gold");

    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);

    const errors: string[] = [];
    const origError = console.error;
    console.error = (...args: unknown[]) =>
      errors.push(args.map(String).join(" "));

    let root: ReturnType<typeof hydrateRoot>;
    try {
      await act(async () => {
        root = hydrateRoot(container, <OpeningLoader />, {
          onRecoverableError: (e) => errors.push(String(e)),
        });
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(250);
      });
      expect(errors).toEqual([]);
      expect(container.querySelector("[data-opening-loader]")).toBeNull();
    } finally {
      console.error = origError;
      await act(async () => {
        root!.unmount();
      });
      container.remove();
    }
  });

  it("waits for active Hero image readiness and dismisses immediately on load or error without fake delays", async () => {
    const heroImg = document.createElement("img");
    heroImg.setAttribute("data-hero-primary-image", "true");
    Object.defineProperty(heroImg, "complete", {
      value: false,
      configurable: true,
    });
    document.body.appendChild(heroImg);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(<OpeningLoader />);
      });

      // Loader remains active while critical hero image is still loading.
      expect(
        container
          .querySelector("[data-opening-loader]")
          ?.getAttribute("data-opening-loader"),
      ).toBe("active");

      // Simulate hero image error fallback -> loader still recovers & fades out cleanly.
      await act(async () => {
        heroImg.dispatchEvent(new Event("error"));
        await Promise.resolve();
      });

      expect(
        container
          .querySelector("[data-opening-loader]")
          ?.getAttribute("data-opening-loader"),
      ).toBe("exiting");

      await act(async () => {
        await vi.advanceTimersByTimeAsync(230);
      });

      expect(container.querySelector("[data-opening-loader]")).toBeNull();
    } finally {
      await act(async () => {
        root.unmount();
      });
      heroImg.remove();
      container.remove();
    }
  });

  it("dismisses immediately without animation delay when prefers-reduced-motion is enabled", async () => {
    window.matchMedia = mockMatchMedia(true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(<OpeningLoader />);
        await Promise.resolve();
      });
      expect(container.querySelector("[data-opening-loader]")).toBeNull();
    } finally {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });
});
