import { randomBytes } from "node:crypto";
import path from "node:path";
import { resolveMediaRoot } from "@/modules/catalog/media/media-root";
import { resolveSafeMediaAbsolutePath } from "@/modules/catalog/media/paths";
import type { HomepageContentImageAllowedMime } from "@/modules/storefront/homepage-content/constants";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";

const SAFE_CONTENT_ID = /^hcontent_[a-f0-9]{32}$/;
const SAFE_VERSION = /^[a-f0-9]{8,32}$/;

export function assertSafeHomepageContentId(value: string): string {
  if (!SAFE_CONTENT_ID.test(value)) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Invalid homepage content id.",
    );
  }
  return value;
}

export function assertSafeVersionToken(value: string): string {
  if (!SAFE_VERSION.test(value)) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Invalid media version token.",
    );
  }
  return value;
}

/**
 * Generates an immutable, cache-busting hex version token from the file checksum
 * plus a random suffix so re-uploading or replacing even identical content never collides.
 */
export function buildUniqueMediaVersion(checksum: string): string {
  const prefix = checksum.trim().toLowerCase().slice(0, 12);
  const nonce = randomBytes(4).toString("hex");
  return assertSafeVersionToken(`${prefix}${nonce}`);
}

export function extensionForMime(mime: HomepageContentImageAllowedMime): string {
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

export function relativeHomepageContentOriginalPath(
  itemId: string,
  mime: HomepageContentImageAllowedMime,
  version: string,
): string {
  assertSafeHomepageContentId(itemId);
  const safeVersion = assertSafeVersionToken(version);
  const ext = extensionForMime(mime);
  return path.posix.join(
    "homepage-content",
    itemId,
    "original",
    `${itemId}.${safeVersion}.${ext}`,
  );
}

export function relativeHomepageContentVariantPath(
  itemId: string,
  format: "webp" | "avif",
  version: string,
): string {
  assertSafeHomepageContentId(itemId);
  const safeVersion = assertSafeVersionToken(version);
  return path.posix.join(
    "homepage-content",
    itemId,
    "variants",
    `${itemId}.${safeVersion}.${format}`,
  );
}

export function resolveHomepageContentMediaAbsolutePath(
  relativePath: string,
  mediaRoot = resolveMediaRoot(),
): string {
  try {
    return resolveSafeMediaAbsolutePath(relativePath, mediaRoot);
  } catch {
    throw new HomepageContentDomainError("VALIDATION", "Invalid media path.");
  }
}
