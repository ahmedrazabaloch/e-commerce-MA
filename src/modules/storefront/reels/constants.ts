/** Homepage reel video constraints (independent of product/hero image limits). */

export const REEL_MAX_COUNT = 20;
export const REEL_VIDEO_MAX_BYTES = 40 * 1024 * 1024;

export const REEL_VIDEO_ALLOWED_MIME = ["video/mp4"] as const;

export type ReelVideoAllowedMime = (typeof REEL_VIDEO_ALLOWED_MIME)[number];

export const REEL_LEGACY_KEYS = [
  "reel-01",
  "reel-02",
  "reel-03",
  "reel-04",
  "reel-05",
  "reel-06",
  "reel-07",
] as const;

export type ReelLegacyKey = (typeof REEL_LEGACY_KEYS)[number];
