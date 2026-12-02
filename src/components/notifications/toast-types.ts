export type ToastVariant = "SUCCESS" | "ERROR" | "WARNING" | "INFO";

export type ToastOptions = {
  id?: string;
  /** Milliseconds. `0` keeps the toast until manual dismiss. */
  duration?: number;
  dismissible?: boolean;
};

export type ToastRecord = {
  id: string;
  variant: ToastVariant;
  message: string;
  duration: number;
  dismissible: boolean;
  createdAt: number;
};

export const TOAST_MAX_VISIBLE = 3;
export const TOAST_MAX_QUEUED = 5;
export const TOAST_DEDUPE_WINDOW_MS = 4_000;

export const TOAST_DEFAULT_DURATIONS: Record<ToastVariant, number> = {
  SUCCESS: 4_000,
  INFO: 4_000,
  WARNING: 6_000,
  ERROR: 8_000,
};

export const TOAST_Z_INDEX_CLASS = "z-[70]";

export function isAssertiveVariant(variant: ToastVariant): boolean {
  return variant === "ERROR";
}
