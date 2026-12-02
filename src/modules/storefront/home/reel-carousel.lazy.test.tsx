// @vitest-environment jsdom
import { act } from "react";
import { renderToString } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ReelCarousel } from "@/components/storefront/home/reel-carousel";
import { REEL_SLIDES } from "@/modules/storefront/home/reels";

describe("ReelCarousel lazy video loading", () => {
  const reactEnv = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  let previousActEnv: boolean | undefined;
  let previousMatchMedia: typeof window.matchMedia;
  let previousIntersectionObserver: typeof globalThis.IntersectionObserver;

  beforeAll(() => {
    previousActEnv = reactEnv.IS_REACT_ACT_ENVIRONMENT;
    reactEnv.IS_REACT_ACT_ENVIRONMENT = true;
    previousMatchMedia = window.matchMedia;
    previousIntersectionObserver = globalThis.IntersectionObserver;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterAll(() => {
    reactEnv.IS_REACT_ACT_ENVIRONMENT = previousActEnv;
    window.matchMedia = previousMatchMedia;
    globalThis.IntersectionObserver = previousIntersectionObserver;
  });

  it("renders zero strip <video src> elements on SSR and before viewport intersection", async () => {
    const ssrHtml = renderToString(<ReelCarousel slides={REEL_SLIDES} />);
    expect(ssrHtml).not.toContain('src="/reels/');

    const observerCallbacks: IntersectionObserverCallback[] = [];
    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = "";
      readonly thresholds = [0];
      constructor(cb: IntersectionObserverCallback) {
        observerCallbacks.push(cb);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }
    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<ReelCarousel slides={REEL_SLIDES} />);
    });

    // Initially unactivated: 0 MP4 sources attached (only the unsrc'd lightbox video exists)
    expect(container.querySelectorAll("video[src]").length).toBe(0);

    // Simulate scrolling within 200px of Reels showcase -> attaches only the initial window (<= 3, never all 7)
    await act(async () => {
      observerCallbacks[0]?.(
        [
          {
            isIntersecting: true,
            intersectionRatio: 0.1,
            target: container.firstElementChild as Element,
          } as IntersectionObserverEntry,
        ],
        {} as IntersectionObserver,
      );
    });

    const mountedSourcesAfterApproach = Array.from(
      container.querySelectorAll("video[src]"),
    ).map((el) => el.getAttribute("src"));
    expect(mountedSourcesAfterApproach.length).toBeGreaterThan(0);
    expect(mountedSourcesAfterApproach.length).toBeLessThanOrEqual(3);
    expect(mountedSourcesAfterApproach.length).toBeLessThan(REEL_SLIDES.length);

    await act(async () => {
      root.unmount();
    });
    container.remove();
  });
});
