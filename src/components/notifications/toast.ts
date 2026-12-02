"use client";

import { createToastStore, type ToastStore } from "./toast-store";
import type { ToastOptions, ToastVariant } from "./toast-types";

/**
 * Client-only toast singleton. Never created during SSR / server request handling.
 * Imperative callers must run in the browser (event handlers, client effects).
 */
let clientStore: ToastStore | null = null;

export function getClientToastStore(): ToastStore | null {
  if (typeof window === "undefined") {
    return null;
  }
  if (!clientStore) {
    clientStore = createToastStore();
  }
  return clientStore;
}

/** Test-only reset — keeps the singleton from leaking across Vitest files. */
export function __resetClientToastStoreForTests(): void {
  clientStore?.clear();
  clientStore = null;
}

function pushVariant(
  variant: ToastVariant,
  message: string,
  options?: ToastOptions,
): string {
  const store = getClientToastStore();
  if (!store) {
    return "";
  }
  return store.push(variant, message, options);
}

export const toast = {
  success(message: string, options?: ToastOptions): string {
    return pushVariant("SUCCESS", message, options);
  },
  error(message: string, options?: ToastOptions): string {
    return pushVariant("ERROR", message, options);
  },
  warning(message: string, options?: ToastOptions): string {
    return pushVariant("WARNING", message, options);
  },
  info(message: string, options?: ToastOptions): string {
    return pushVariant("INFO", message, options);
  },
  dismiss(id: string): void {
    getClientToastStore()?.dismiss(id);
  },
  clear(): void {
    getClientToastStore()?.clear();
  },
};
