import path from "node:path";
import { resolveMediaRoot } from "@/modules/catalog/media/media-root";
import { resolveSafeMediaAbsolutePath } from "@/modules/catalog/media/paths";
import { ReelDomainError } from "@/modules/storefront/reels/errors";

const SAFE_REEL_ID = /^reel_[a-f0-9]{32}$/;

export function assertSafeHomepageReelId(value: string): string {
  if (!SAFE_REEL_ID.test(value)) {
    throw new ReelDomainError("VALIDATION", "Invalid reel id.");
  }
  return value;
}

/**
 * Relative DB locator for reel originals.
 * Shape: reels/{reelId}/original/{reelId}.mp4
 */
export function relativeReelOriginalPath(reelId: string): string {
  const id = assertSafeHomepageReelId(reelId);
  return path.posix.join("reels", id, "original", `${id}.mp4`);
}

export function absoluteReelOriginalPath(reelId: string): string {
  return resolveSafeMediaAbsolutePath(
    relativeReelOriginalPath(reelId),
    resolveMediaRoot(),
  );
}

export function publicReelMediaPath(reelId: string, updatedAt: Date): string {
  const id = assertSafeHomepageReelId(reelId);
  return `/api/media/reels/${id}?v=${updatedAt.getTime()}`;
}

export function adminReelPreviewPath(reelId: string, updatedAt: Date): string {
  const id = assertSafeHomepageReelId(reelId);
  return `/api/admin/homepage/reels/${id}?v=${updatedAt.getTime()}`;
}
