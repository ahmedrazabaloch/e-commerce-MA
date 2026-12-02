import { afterEach, describe, expect, it, vi } from "vitest";
import { createToastStore, type ToastTimerApi } from "./toast-store";
import {
  TOAST_DEFAULT_DURATIONS,
  TOAST_MAX_QUEUED,
  TOAST_MAX_VISIBLE,
} from "./toast-types";

function createFakeTimers(): ToastTimerApi & {
  flush: (ms: number) => void;
  advance: (ms: number) => void;
} {
  let now = 1_000;
  const timers = new Map<number, { fireAt: number; handler: () => void }>();
  let nextHandle = 1;

  return {
    now: () => now,
    setTimeout(handler, delayMs) {
      const handle = nextHandle;
      nextHandle += 1;
      timers.set(handle, { fireAt: now + delayMs, handler });
      return handle;
    },
    clearTimeout(handle) {
      timers.delete(handle as number);
    },
    advance(ms: number) {
      now += ms;
      const due = [...timers.entries()]
        .filter(([, timer]) => timer.fireAt <= now)
        .sort((a, b) => a[1].fireAt - b[1].fireAt);
      for (const [handle, timer] of due) {
        timers.delete(handle);
        timer.handler();
      }
    },
    flush(ms: number) {
      this.advance(ms);
    },
  };
}

describe("toast store queue and dedupe", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ignores blank messages", () => {
    const store = createToastStore({ createId: () => "a" });
    expect(store.push("INFO", "   ")).toBe("");
    expect(store.getSnapshot()).toEqual([]);
  });

  it("applies variant default durations and sticky duration 0", () => {
    const timers = createFakeTimers();
    const store = createToastStore({
      timers,
      createId: () => "sticky",
    });

    store.push("ERROR", "Failed");
    expect(store.getSnapshot()[0]?.duration).toBe(
      TOAST_DEFAULT_DURATIONS.ERROR,
    );

    store.clear();
    store.push("SUCCESS", "Saved", { duration: 0 });
    timers.advance(60_000);
    expect(store.getSnapshot()).toHaveLength(1);
  });

  it("auto-dismisses after the configured duration", () => {
    const timers = createFakeTimers();
    let n = 0;
    const store = createToastStore({
      timers,
      createId: () => `t-${(n += 1)}`,
    });

    store.push("SUCCESS", "Saved", { duration: 1_000 });
    expect(store.getSnapshot()).toHaveLength(1);
    timers.advance(999);
    expect(store.getSnapshot()).toHaveLength(1);
    timers.advance(1);
    expect(store.getSnapshot()).toHaveLength(0);
  });

  it("dedupes identical variant+message within the window and refreshes the timer", () => {
    const timers = createFakeTimers();
    let n = 0;
    const store = createToastStore({
      timers,
      createId: () => `t-${(n += 1)}`,
    });

    const first = store.push("WARNING", "Low stock", { duration: 2_000 });
    timers.advance(500);
    const second = store.push("WARNING", "Low stock", { duration: 2_000 });
    expect(second).toBe(first);
    expect(store.getSnapshot()).toHaveLength(1);
    timers.advance(1_999);
    expect(store.getSnapshot()).toHaveLength(1);
    timers.advance(1);
    expect(store.getSnapshot()).toHaveLength(0);
  });

  it("replaces an existing toast when the same id is reused", () => {
    const timers = createFakeTimers();
    const store = createToastStore({ timers, createId: () => "generated" });

    store.push("INFO", "One", { id: "ops", duration: 5_000 });
    store.push("ERROR", "Two", { id: "ops", duration: 5_000 });
    const snapshot = store.getSnapshot();
    expect(snapshot).toHaveLength(1);
    expect(snapshot[0]).toMatchObject({
      id: "ops",
      variant: "ERROR",
      message: "Two",
    });
  });

  it("enforces max queued and max visible limits", () => {
    const timers = createFakeTimers();
    let n = 0;
    const store = createToastStore({
      timers,
      createId: () => `t-${(n += 1)}`,
    });

    for (let i = 1; i <= TOAST_MAX_QUEUED + 2; i += 1) {
      store.push("INFO", `Message ${i}`, { duration: 0 });
    }

    const snapshot = store.getSnapshot();
    expect(snapshot).toHaveLength(TOAST_MAX_QUEUED);
    expect(snapshot[0]?.message).toBe("Message 3");
    expect(snapshot[snapshot.length - 1]?.message).toBe(
      `Message ${TOAST_MAX_QUEUED + 2}`,
    );

    const visible = store.getVisible();
    expect(visible).toHaveLength(TOAST_MAX_VISIBLE);
    expect(visible.map((toast) => toast.message)).toEqual([
      `Message ${TOAST_MAX_QUEUED}`,
      `Message ${TOAST_MAX_QUEUED + 1}`,
      `Message ${TOAST_MAX_QUEUED + 2}`,
    ]);
  });

  it("supports manual dismiss and clear", () => {
    const timers = createFakeTimers();
    let n = 0;
    const store = createToastStore({
      timers,
      createId: () => `t-${(n += 1)}`,
    });

    const a = store.push("INFO", "A", { duration: 0 });
    const b = store.push("INFO", "B", { duration: 0 });
    store.dismiss(a);
    expect(store.getSnapshot().map((toast) => toast.id)).toEqual([b]);
    store.clear();
    expect(store.getSnapshot()).toEqual([]);
  });

  it("pauses and resumes auto-dismiss without dropping remaining time", () => {
    const timers = createFakeTimers();
    const store = createToastStore({
      timers,
      createId: () => "pause-me",
    });

    store.push("INFO", "Hold", { duration: 1_000 });
    timers.advance(400);
    store.pause("pause-me");
    timers.advance(5_000);
    expect(store.getSnapshot()).toHaveLength(1);
    store.resume("pause-me");
    timers.advance(599);
    expect(store.getSnapshot()).toHaveLength(1);
    timers.advance(1);
    expect(store.getSnapshot()).toHaveLength(0);
  });

  it("does not touch browser timers during store construction", () => {
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
    const store = createToastStore({ createId: () => "boot" });
    expect(store.getSnapshot()).toEqual([]);
    expect(setTimeoutSpy).not.toHaveBeenCalled();
  });
});
