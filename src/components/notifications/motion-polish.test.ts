import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  TOAST_ENTER_CLASS,
  TOAST_EXIT_CLASS,
  TOAST_EXIT_DURATION_MS,
} from "./toast-styles";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("motion polish — toast enter/exit", () => {
  it("exports enter/exit classes and exit duration within the polish budget", () => {
    expect(TOAST_ENTER_CLASS).toBe("ma-toast-enter");
    expect(TOAST_EXIT_CLASS).toBe("ma-toast-exit");
    expect(TOAST_EXIT_DURATION_MS).toBeGreaterThanOrEqual(160);
    expect(TOAST_EXIT_DURATION_MS).toBeLessThanOrEqual(220);
  });

  it("wires scoped keyframes with ease-out enter and ease-in exit", () => {
    const css = readSrc("src/app/globals.css");
    expect(css).toContain("@keyframes ma-toast-enter");
    expect(css).toContain("@keyframes ma-toast-exit");
    expect(css).toContain("translateY(0.5rem)");
    expect(css).toContain("scale(0.98)");
    expect(css).toMatch(/ma-toast-enter[\s\S]*240ms/);
    expect(css).toMatch(/ma-toast-exit[\s\S]*180ms/);
    expect(css).toMatch(/ma-toast-exit[\s\S]*ease-in/);
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).toMatch(
      /prefers-reduced-motion: reduce[\s\S]*\.ma-toast-enter[\s\S]*animation:\s*none/,
    );
  });

  it("buffers store dismiss with an exit phase without resetting timers incorrectly", () => {
    const provider = readSrc("src/components/notifications/toast-provider.tsx");
    const item = readSrc("src/components/notifications/toast-item.tsx");
    const styles = readSrc("src/components/notifications/toast-styles.ts");

    expect(provider).toContain("TOAST_EXIT_DURATION_MS");
    expect(provider).toContain("exitingToasts");
    expect(provider).toContain("displayedToasts");
    expect(provider).toContain("prefersReducedMotion");
    expect(provider).toContain("data-toast-live");
    expect(provider).not.toContain("transition-all");

    expect(item).toContain("data-toast-phase");
    expect(item).toContain("exiting ? TOAST_EXIT_CLASS : TOAST_ENTER_CLASS");
    expect(item).toContain("if (!exiting)");
    expect(item).toContain('aria-hidden="true"');
    expect(item).not.toContain("aria-live");

    expect(styles).toContain('TOAST_ENTER_CLASS = "ma-toast-enter"');
    expect(styles).toContain('TOAST_EXIT_CLASS = "ma-toast-exit"');
    expect(styles).toContain("TOAST_EXIT_DURATION_MS = 180");
  });

  it("keeps queue, live-region, and AuthErrorToast contracts intact", () => {
    const provider = readSrc("src/components/notifications/toast-provider.tsx");
    const types = readSrc("src/components/notifications/toast-types.ts");
    const authToast = readSrc("src/components/auth/auth-error-toast.tsx");

    expect(provider).toContain("TOAST_MAX_VISIBLE");
    expect(provider).toContain('aria-live="polite"');
    expect(provider).toContain('aria-live="assertive"');
    expect(types).toContain("TOAST_MAX_VISIBLE = 3");
    expect(types).toContain("TOAST_DEDUPE_WINDOW_MS");
    expect(authToast).toContain("export function AuthErrorToast");
  });
});

describe("motion polish — reels hover", () => {
  it("uses transform-only hover scale with ~300ms ease-out and reduced-motion off", () => {
    const carousel = readSrc(
      "src/components/storefront/home/reel-carousel.tsx",
    );
    expect(carousel).toContain("transition-transform duration-300 ease-out");
    expect(carousel).toContain("scale-[1.02]");
    expect(carousel).toContain('reducedMotion && "transition-none"');
    expect(carousel).toContain("prefers-reduced-motion");
    expect(carousel).toContain("REEL_AUTOPLAY_MS");
    expect(carousel).toContain("playAllEligibleVideos");
    expect(carousel).not.toContain("transition-all");
    expect(carousel).not.toContain("opacity-80");
    expect(carousel).not.toContain("ring-offset");
    expect(carousel).not.toContain("scale-[1.05]");
    expect(carousel).not.toMatch(/isActive\s*\?\s*["'`][^"'`]*ring-brand-gold/);
  });

  it("does not change hero carousel timing or reel autoplay contract", () => {
    const hero = readSrc("src/components/storefront/home/hero-carousel.tsx");
    const reels = readSrc("src/modules/storefront/home/reels.ts");
    expect(hero).toContain("HERO_AUTOPLAY_MS");
    expect(reels).toContain("REEL_AUTOPLAY_MS = 5000");
  });
});

describe("motion polish — shared controls and overlays", () => {
  it("uses property-specific button transitions and preserves disabled cursor", () => {
    const adminButtonStyles = readSrc(
      "src/components/admin/admin-button-styles.ts",
    );
    expect(adminButtonStyles).toContain(
      "transition-[background-color,color,border-color,opacity,transform] duration-200 ease-out",
    );
    expect(adminButtonStyles).toContain("disabled:cursor-not-allowed");
    expect(adminButtonStyles).toContain("motion-reduce:transition-none");
    expect(adminButtonStyles).not.toContain("transition-all");
  });

  it("polishes drawer/modal entrances without redesigning layout", () => {
    const bag = readSrc("src/components/storefront/bag-drawer.tsx");
    const wishlist = readSrc("src/components/storefront/wishlist-drawer.tsx");
    const mobile = readSrc("src/components/storefront/mobile-nav.tsx");
    const search = readSrc("src/components/storefront/search-dialog.tsx");
    const newsletter = readSrc(
      "src/components/storefront/newsletter/newsletter-popup.tsx",
    );

    for (const source of [bag, wishlist, mobile, search, newsletter]) {
      expect(source).toContain("duration-300");
      expect(source).toContain("motion-reduce:animate-none");
      expect(source).toContain("animate-in fade-in");
    }

    expect(bag).toContain("slide-in-from-right");
    expect(wishlist).toContain("slide-in-from-right");
    expect(mobile).toContain("slide-in-from-left");
    expect(search).toContain("slide-in-from-top");
    expect(newsletter).toContain("fade-in");
  });
});
