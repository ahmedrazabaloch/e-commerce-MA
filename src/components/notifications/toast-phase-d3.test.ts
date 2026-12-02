import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Phase D3 global toast contracts", () => {
  it("mounts ToastProvider in the root layout only", () => {
    const root = readSrc("src/app/layout.tsx");
    expect(root).toContain(
      'import { ToastProvider } from "@/components/notifications/toast-provider"',
    );
    expect(root).toContain("<ToastProvider>{children}</ToastProvider>");

    const storefront = readSrc("src/app/(storefront)/layout.tsx");
    const admin = readSrc("src/app/(admin)/admin/layout.tsx");
    const auth = readSrc("src/app/auth/layout.tsx");
    expect(storefront).not.toContain("ToastProvider");
    expect(admin).not.toContain("ToastProvider");
    expect(auth).not.toContain("ToastProvider");
  });

  it("keeps the imperative store client-only and SSR-safe", () => {
    const api = readSrc("src/components/notifications/toast.ts");
    const store = readSrc("src/components/notifications/toast-store.ts");
    const provider = readSrc("src/components/notifications/toast-provider.tsx");

    expect(api.startsWith('"use client"')).toBe(true);
    expect(api).toContain('typeof window === "undefined"');
    expect(api).toContain("createToastStore()");
    expect(api).toContain("export const toast");
    expect(api).toContain("success(message: string, options?: ToastOptions)");
    expect(api).toContain("error(message: string, options?: ToastOptions)");
    expect(api).toContain("warning(message: string, options?: ToastOptions)");
    expect(api).toContain("info(message: string, options?: ToastOptions)");

    expect(store).toContain("never at construction");
    expect(provider).toContain("useSyncExternalStore");
    expect(provider).toContain("getServerSnapshot");
    expect(provider).toContain("EMPTY_TOASTS");
  });

  it("uses polite and assertive live regions without duplicating roles on visual toasts", () => {
    const provider = readSrc("src/components/notifications/toast-provider.tsx");
    const item = readSrc("src/components/notifications/toast-item.tsx");

    expect(provider).toContain('aria-live="polite"');
    expect(provider).toContain('aria-live="assertive"');
    expect(provider).toContain('data-toast-live="polite"');
    expect(provider).toContain('data-toast-live="assertive"');
    expect(provider).toContain('className="sr-only"');

    expect(item).toContain('aria-hidden="true"');
    expect(item).not.toContain('role="alert"');
    expect(item).not.toContain('role="status"');
    expect(item).not.toContain("aria-live");
  });

  it("preserves AuthErrorToast and auth-specific recovery actions", () => {
    const authToast = readSrc("src/components/auth/auth-error-toast.tsx");
    const login = readSrc("src/components/auth/login-form.tsx");

    expect(authToast).toContain("export function AuthErrorToast");
    expect(authToast).toContain("Retry Google");
    expect(authToast).toContain("Use email sign-in");
    expect(authToast).toContain('role="alert"');
    expect(login).toContain("AuthErrorToast");
    expect(login).toContain("authErrorNeedsRecoveryActions");
  });

  it("layers above drawers, reel lightbox, and newsletter popup", () => {
    const styles = readSrc("src/components/notifications/toast-styles.ts");
    const types = readSrc("src/components/notifications/toast-types.ts");
    expect(styles).toContain("z-[70]");
    expect(types).toContain('TOAST_Z_INDEX_CLASS = "z-[70]"');

    const newsletter = readSrc(
      "src/components/storefront/newsletter/newsletter-popup.tsx",
    );
    expect(newsletter).toContain("z-[60]");
  });

  it("respects reduced-motion and documents queue policy constants", () => {
    const styles = readSrc("src/components/notifications/toast-styles.ts");
    const types = readSrc("src/components/notifications/toast-types.ts");

    expect(styles).toContain("motion-reduce:transition-none");
    expect(types).toContain("TOAST_MAX_VISIBLE = 3");
    expect(types).toContain("TOAST_MAX_QUEUED = 5");
    expect(types).toContain("TOAST_DEDUPE_WINDOW_MS = 4_000");
    expect(types).toContain("SUCCESS: 4_000");
    expect(types).toContain("ERROR: 8_000");
  });

  it("does not introduce a toast dependency package", () => {
    const pkg = JSON.parse(readSrc("package.json")) as {
      dependencies: Record<string, string>;
      devDependencies: Record<string, string>;
    };
    const all = {
      ...pkg.dependencies,
      ...pkg.devDependencies,
    };
    expect(all["sonner"]).toBeUndefined();
    expect(all["react-hot-toast"]).toBeUndefined();
    expect(all["react-toastify"]).toBeUndefined();
    expect(all["notistack"]).toBeUndefined();
  });
});
