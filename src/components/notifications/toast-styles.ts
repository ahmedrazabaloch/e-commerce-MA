import type { ToastVariant } from "./toast-types";

/** Enter ~240ms; exit ~180ms — see globals.css keyframes. */
export const TOAST_EXIT_DURATION_MS = 180;

export const TOAST_VIEWPORT_CLASS =
  "pointer-events-none fixed inset-x-0 bottom-0 z-[70] flex flex-col items-center gap-2 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:inset-x-auto md:right-0 md:items-end md:p-6";

export const TOAST_ITEM_BASE_CLASS =
  "pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-sm border bg-brand-ivory px-3 py-3 text-sm text-brand-espresso shadow-md outline-none";

export const TOAST_ENTER_CLASS = "ma-toast-enter";
export const TOAST_EXIT_CLASS = "ma-toast-exit";

export const TOAST_VARIANT_CLASS: Record<ToastVariant, string> = {
  SUCCESS: "border-emerald-700/30",
  ERROR: "border-rose-300 bg-rose-50 text-rose-950",
  WARNING: "border-amber-700/35 bg-amber-50 text-amber-950",
  INFO: "border-brand-espresso/20",
};

export const TOAST_ICON_CLASS: Record<ToastVariant, string> = {
  SUCCESS: "text-emerald-800",
  ERROR: "text-rose-800",
  WARNING: "text-amber-800",
  INFO: "text-brand-espresso/70",
};

export const TOAST_DISMISS_CLASS =
  "text-brand-espresso/70 hover:text-brand-espresso focus-visible:ring-brand-gold shrink-0 rounded-sm text-xs tracking-wide underline underline-offset-2 transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:outline-none motion-reduce:transition-none";
