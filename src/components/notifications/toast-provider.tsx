"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AuthToastFlashListener } from "./auth-toast-flash-listener";
import { getClientToastStore } from "./toast";
import { ToastItem } from "./toast-item";
import { TOAST_EXIT_DURATION_MS, TOAST_VIEWPORT_CLASS } from "./toast-styles";
import {
  isAssertiveVariant,
  TOAST_MAX_VISIBLE,
  type ToastRecord,
  type ToastVariant,
} from "./toast-types";

const EMPTY_TOASTS: readonly ToastRecord[] = Object.freeze([]);

type ToastContextValue = {
  toasts: readonly ToastRecord[];
  visibleToasts: readonly ToastRecord[];
  dismiss: (id: string) => void;
  clear: () => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

function subscribeToClientStore(onStoreChange: () => void): () => void {
  const store = getClientToastStore();
  if (!store) {
    return () => undefined;
  }
  return store.subscribe(onStoreChange);
}

function getClientSnapshot(): readonly ToastRecord[] {
  return getClientToastStore()?.getSnapshot() ?? EMPTY_TOASTS;
}

function getServerSnapshot(): readonly ToastRecord[] {
  return EMPTY_TOASTS;
}

function useToastStoreSnapshot(): readonly ToastRecord[] {
  return useSyncExternalStore(
    subscribeToClientStore,
    getClientSnapshot,
    getServerSnapshot,
  );
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function announceForVariant(
  variant: ToastVariant,
  message: string,
  setPolite: (value: string) => void,
  setAssertive: (value: string) => void,
): void {
  if (isAssertiveVariant(variant)) {
    setPolite("");
    setAssertive("");
    // Clear then set so identical consecutive errors re-announce.
    queueMicrotask(() => {
      setAssertive(message);
    });
    return;
  }
  setAssertive("");
  setPolite("");
  queueMicrotask(() => {
    setPolite(message);
  });
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const toasts = useToastStoreSnapshot();
  const [politeAnnouncement, setPoliteAnnouncement] = useState("");
  const [assertiveAnnouncement, setAssertiveAnnouncement] = useState("");
  const [exitingToasts, setExitingToasts] = useState<ToastRecord[]>([]);
  const announcedRef = useRef<Map<string, string>>(new Map());
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const prevVisibleRef = useRef<ToastRecord[]>([]);
  const exitTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const visibleToasts = useMemo(
    () => toasts.slice(-TOAST_MAX_VISIBLE),
    [toasts],
  );

  const dismiss = useCallback((id: string) => {
    getClientToastStore()?.dismiss(id);
  }, []);

  const clear = useCallback(() => {
    getClientToastStore()?.clear();
  }, []);

  const pause = useCallback((id: string) => {
    getClientToastStore()?.pause(id);
  }, []);

  const resume = useCallback((id: string) => {
    getClientToastStore()?.resume(id);
  }, []);

  useEffect(() => {
    const previous = announcedRef.current;
    const next = new Map<string, string>();
    for (const toast of toasts) {
      next.set(toast.id, toast.message);
      if (previous.get(toast.id) !== toast.message) {
        announceForVariant(
          toast.variant,
          toast.message,
          setPoliteAnnouncement,
          setAssertiveAnnouncement,
        );
      }
    }
    announcedRef.current = next;
  }, [toasts]);

  useEffect(() => {
    const currentIds = new Set(visibleToasts.map((toast) => toast.id));
    const removed = prevVisibleRef.current.filter(
      (toast) => !currentIds.has(toast.id),
    );

    for (const toast of visibleToasts) {
      const pending = exitTimersRef.current.get(toast.id);
      if (pending) {
        clearTimeout(pending);
        exitTimersRef.current.delete(toast.id);
      }
    }

    if (removed.length > 0) {
      const exitMs = prefersReducedMotion() ? 0 : TOAST_EXIT_DURATION_MS;
      setExitingToasts((prev) => {
        const next = [...prev];
        for (const toast of removed) {
          if (!next.some((entry) => entry.id === toast.id)) {
            next.push(toast);
          }
        }
        return next;
      });

      for (const toast of removed) {
        if (exitTimersRef.current.has(toast.id)) {
          continue;
        }
        const handle = setTimeout(() => {
          exitTimersRef.current.delete(toast.id);
          setExitingToasts((prev) =>
            prev.filter((entry) => entry.id !== toast.id),
          );
        }, exitMs);
        exitTimersRef.current.set(toast.id, handle);
      }
    }

    setExitingToasts((prev) =>
      prev.filter((toast) => !currentIds.has(toast.id)),
    );
    prevVisibleRef.current = [...visibleToasts];
  }, [visibleToasts]);

  useEffect(() => {
    const timers = exitTimersRef.current;
    return () => {
      for (const handle of timers.values()) {
        clearTimeout(handle);
      }
      timers.clear();
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== "Escape" || event.defaultPrevented) {
        return;
      }
      const viewport = viewportRef.current;
      if (!viewport) {
        return;
      }
      const active = document.activeElement;
      if (!active || !viewport.contains(active)) {
        return;
      }
      const top = visibleToasts[visibleToasts.length - 1];
      if (!top?.dismissible) {
        return;
      }
      event.preventDefault();
      dismiss(top.id);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dismiss, visibleToasts]);

  const displayedToasts = useMemo(() => {
    const activeIds = new Set(visibleToasts.map((toast) => toast.id));
    const exitingOnly = exitingToasts.filter(
      (toast) => !activeIds.has(toast.id),
    );
    return [...visibleToasts, ...exitingOnly];
  }, [visibleToasts, exitingToasts]);

  const exitingIds = useMemo(
    () => new Set(exitingToasts.map((toast) => toast.id)),
    [exitingToasts],
  );

  const contextValue = useMemo<ToastContextValue>(
    () => ({
      toasts,
      visibleToasts,
      dismiss,
      clear,
    }),
    [toasts, visibleToasts, dismiss, clear],
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <AuthToastFlashListener />
      <div
        ref={viewportRef}
        data-toast-viewport="true"
        className={TOAST_VIEWPORT_CLASS}
      >
        <div
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
          data-toast-live="polite"
        >
          {politeAnnouncement}
        </div>
        <div
          aria-live="assertive"
          aria-atomic="true"
          className="sr-only"
          data-toast-live="assertive"
        >
          {assertiveAnnouncement}
        </div>
        <ol className="flex w-full max-w-sm list-none flex-col gap-2 md:items-end">
          {displayedToasts.map((toast) => {
            const exiting =
              exitingIds.has(toast.id) &&
              !visibleToasts.some((entry) => entry.id === toast.id);
            return (
              <li key={toast.id} className="w-full">
                <ToastItem
                  toast={toast}
                  exiting={exiting}
                  onDismiss={dismiss}
                  onPause={pause}
                  onResume={resume}
                />
              </li>
            );
          })}
        </ol>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const value = useContext(ToastContext);
  if (!value) {
    throw new Error("useToast must be used within ToastProvider");
  }
  return value;
}
