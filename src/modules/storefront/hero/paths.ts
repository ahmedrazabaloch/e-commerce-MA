import path from "node:path";
import { resolveMediaRoot } from "@/modules/catalog/media/media-root";
import { resolveSafeMediaAbsolutePath } from "@/modules/catalog/media/paths";
import type {
  HeroImageAllowedMime,
  HeroImageSlot,
} from "@/modules/storefront/hero/constants";
import { HeroDomainError } from "@/modules/storefront/hero/errors";

const SAFE_SLIDE_ID = /^hero_[a-f0-9]{32}$/;
const SAFE_VERSION = /^[a-f0-9]{8,32}$/;

export function assertSafeHeroSlideId(value: string): string {
  if (!SAFE_SLIDE_ID.test(value)) {
    throw new HeroDomainError("VALIDATION", "Invalid hero slide id.");
  }
  return value;
}

export function assertSafeVersionToken(value: string): string {
  if (!SAFE_VERSION.test(value)) {
    throw new HeroDomainError("VALIDATION", "Invalid media version token.");
  }
  return value;
}

/** First 16 hex chars of a SHA-256 checksum — filesystem-safe content version. */
export function mediaVersionFromChecksum(checksum: string): string {
  const token = checksum.trim().toLowerCase().slice(0, 16);
  return assertSafeVersionToken(token);
}

export function extensionForMime(mime: HeroImageAllowedMime): string {
  switch (mime) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default: {
      const _exhaustive: never = mime;
      return _exhaustive;
    }
  }
}

/**
 * Relative DB locator for hero originals.
 * Unversioned: hero/{slideId}/{slot}/original/{slideId}.{ext}
 * Versioned: hero/{slideId}/{slot}/original/{slideId}.{version}.{ext}
 */
export function relativeHeroOriginalPath(
  slideId: string,
  slot: HeroImageSlot,
  mime: HeroImageAllowedMime,
  version?: string,
): string {
  assertSafeHeroSlideId(slideId);
  const ext = extensionForMime(mime);
  const filename =
    version === undefined
      ? `${slideId}.${ext}`
      : `${slideId}.${assertSafeVersionToken(version)}.${ext}`;
  return path.posix.join("hero", slideId, slot, "original", filename);
}

/**
 * Relative DB locator for hero variants.
 * Unversioned: hero/{slideId}/{slot}/variants/{slideId}.{format}
 * Versioned: hero/{slideId}/{slot}/variants/{slideId}.{version}.{format}
 */
export function relativeHeroVariantPath(
  slideId: string,
  slot: HeroImageSlot,
  format: "webp" | "avif",
  version?: string,
): string {
  assertSafeHeroSlideId(slideId);
  const filename =
    version === undefined
      ? `${slideId}.${format}`
      : `${slideId}.${assertSafeVersionToken(version)}.${format}`;
  return path.posix.join("hero", slideId, slot, "variants", filename);
}

export function resolveHeroMediaAbsolutePath(
  relativePath: string,
  mediaRoot = resolveMediaRoot(),
): string {
  try {
    return resolveSafeMediaAbsolutePath(relativePath, mediaRoot);
  } catch {
    throw new HeroDomainError("VALIDATION", "Invalid media path.");
  }
}
