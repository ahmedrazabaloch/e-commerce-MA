import {
  TOAST_DEDUPE_WINDOW_MS,
  TOAST_DEFAULT_DURATIONS,
  TOAST_MAX_QUEUED,
  TOAST_MAX_VISIBLE,
  type ToastOptions,
  type ToastRecord,
  type ToastVariant,
} from "./toast-types";

export type ToastTimerApi = {
  now: () => number;
  setTimeout: (handler: () => void, delayMs: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

export type ToastIdFactory = () => string;

export type ToastStore = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => readonly ToastRecord[];
  getVisible: () => readonly ToastRecord[];
  push: (
    variant: ToastVariant,
    message: string,
    options?: ToastOptions,
  ) => string;
  dismiss: (id: string) => void;
  clear: () => void;
  pause: (id: string) => void;
  resume: (id: string) => void;
};

type InternalToast = ToastRecord & {
  remainingMs: number;
  timerHandle: unknown | null;
  timerStartedAt: number | null;
  paused: boolean;
};

function defaultTimerApi(): ToastTimerApi {
  return {
    now: () => Date.now(),
    setTimeout: (handler, delayMs) => setTimeout(handler, delayMs),
    clearTimeout: (handle) => {
      clearTimeout(handle as ReturnType<typeof setTimeout>);
    },
  };
}

let idSequence = 0;

function defaultIdFactory(): string {
  idSequence += 1;
  return `toast-${idSequence}`;
}

function normalizeMessage(message: string): string {
  return message.trim();
}

function resolveDuration(variant: ToastVariant, duration?: number): number {
  if (
    typeof duration === "number" &&
    Number.isFinite(duration) &&
    duration >= 0
  ) {
    return duration;
  }
  return TOAST_DEFAULT_DURATIONS[variant];
}

/**
 * Creates an in-memory toast queue. Timers are started only on `push` / `resume`,
 * never at construction — safe for SSR-safe client bootstrap.
 */
export function createToastStore(options?: {
  timers?: ToastTimerApi;
  createId?: ToastIdFactory;
}): ToastStore {
  const timers = options?.timers ?? defaultTimerApi();
  const createId = options?.createId ?? defaultIdFactory;
  const listeners = new Set<() => void>();
  let items: InternalToast[] = [];
  let snapshot: readonly ToastRecord[] = [];

  function publish(): void {
    snapshot = items.map(
      ({ id, variant, message, duration, dismissible, createdAt }) => ({
        id,
        variant,
        message,
        duration,
        dismissible,
        createdAt,
      }),
    );
    for (const listener of listeners) {
      listener();
    }
  }

  function clearTimer(item: InternalToast): void {
    if (item.timerHandle != null) {
      timers.clearTimeout(item.timerHandle);
      item.timerHandle = null;
    }
    item.timerStartedAt = null;
  }

  function scheduleDismiss(item: InternalToast): void {
    clearTimer(item);
    if (item.duration <= 0 || item.remainingMs <= 0 || item.paused) {
      return;
    }
    const startedAt = timers.now();
    item.timerStartedAt = startedAt;
    const delay = item.remainingMs;
    item.timerHandle = timers.setTimeout(() => {
      item.timerHandle = null;
      item.timerStartedAt = null;
      dismiss(item.id);
    }, delay);
  }

  function consumeElapsed(item: InternalToast): void {
    if (item.timerStartedAt == null) {
      return;
    }
    const elapsed = timers.now() - item.timerStartedAt;
    item.remainingMs = Math.max(0, item.remainingMs - elapsed);
    item.timerStartedAt = null;
  }

  function trimQueue(): void {
    while (items.length > TOAST_MAX_QUEUED) {
      const oldest = items[0];
      if (!oldest) {
        break;
      }
      clearTimer(oldest);
      items = items.slice(1);
    }
  }

  function dismiss(id: string): void {
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) {
      return;
    }
    clearTimer(items[index]!);
    items = items.filter((item) => item.id !== id);
    publish();
  }

  function push(
    variant: ToastVariant,
    message: string,
    options?: ToastOptions,
  ): string {
    const normalized = normalizeMessage(message);
    if (!normalized) {
      return "";
    }

    const now = timers.now();
    const duration = resolveDuration(variant, options?.duration);
    const dismissible = options?.dismissible !== false;
    const requestedId = options?.id?.trim();

    if (requestedId) {
      const existingById = items.find((item) => item.id === requestedId);
      if (existingById) {
        clearTimer(existingById);
        existingById.variant = variant;
        existingById.message = normalized;
        existingById.duration = duration;
        existingById.dismissible = dismissible;
        existingById.createdAt = now;
        existingById.remainingMs = duration;
        existingById.paused = false;
        scheduleDismiss(existingById);
        publish();
        return existingById.id;
      }
    }

    const duplicate = items.find(
      (item) =>
        item.variant === variant &&
        item.message === normalized &&
        now - item.createdAt <= TOAST_DEDUPE_WINDOW_MS,
    );
    if (duplicate) {
      clearTimer(duplicate);
      duplicate.createdAt = now;
      duplicate.duration = duration;
      duplicate.dismissible = dismissible;
      duplicate.remainingMs = duration;
      duplicate.paused = false;
      scheduleDismiss(duplicate);
      publish();
      return duplicate.id;
    }

    const id = requestedId && requestedId.length > 0 ? requestedId : createId();
    const next: InternalToast = {
      id,
      variant,
      message: normalized,
      duration,
      dismissible,
      createdAt: now,
      remainingMs: duration,
      timerHandle: null,
      timerStartedAt: null,
      paused: false,
    };
    items = [...items, next];
    trimQueue();
    scheduleDismiss(next);
    publish();
    return id;
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot() {
      return snapshot;
    },
    getVisible() {
      return snapshot.slice(-TOAST_MAX_VISIBLE);
    },
    push,
    dismiss,
    clear() {
      for (const item of items) {
        clearTimer(item);
      }
      items = [];
      publish();
    },
    pause(id) {
      const item = items.find((entry) => entry.id === id);
      if (!item || item.paused || item.duration <= 0) {
        return;
      }
      consumeElapsed(item);
      clearTimer(item);
      item.paused = true;
    },
    resume(id) {
      const item = items.find((entry) => entry.id === id);
      if (!item || !item.paused) {
        return;
      }
      item.paused = false;
      scheduleDismiss(item);
    },
  };
}
