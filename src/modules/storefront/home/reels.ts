/**
 * Homepage reel showcase catalog.
 *
 * Phase 4: static files under `public/reels/`.
 * Phase B redesign: simultaneous muted looping playback + timed carousel motion
 * live in the reel carousel — keep this module data-only.
 */

export type ReelSlide = {
  id: string;
  src: string;
  /** Accessible name for the clip (no decorative marketing copy required). */
  label: string;
};

/** Independent carousel movement interval (video loops are separate). */
export const REEL_AUTOPLAY_MS = 5000;

export const REEL_SLIDES: readonly ReelSlide[] = [
  {
    id: "reel-01",
    src: "/reels/reel-01.mp4",
    label: "Making moment one",
  },
  {
    id: "reel-02",
    src: "/reels/reel-02.mp4",
    label: "Making moment two",
  },
  {
    id: "reel-03",
    src: "/reels/reel-03.mp4",
    label: "Making moment three",
  },
  {
    id: "reel-04",
    src: "/reels/reel-04.mp4",
    label: "Making moment four",
  },
  {
    id: "reel-05",
    src: "/reels/reel-05.mp4",
    label: "Making moment five",
  },
  {
    id: "reel-06",
    src: "/reels/reel-06.mp4",
    label: "Making moment six",
  },
  {
    id: "reel-07",
    src: "/reels/reel-07.mp4",
    label: "Making moment seven",
  },
] as const;

export function reelSlideIndex(
  current: number,
  delta: number,
  length: number,
): number {
  if (length <= 0) return 0;
  return (((current + delta) % length) + length) % length;
}

/** All reel indices remain media-attached while the showcase is eligible. */
export function reelAllIndexes(length: number): ReadonlySet<number> {
  if (length <= 0) return new Set();
  return new Set(Array.from({ length }, (_, index) => index));
}
