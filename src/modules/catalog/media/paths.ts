import path from "node:path";
import { CatalogDomainError } from "@/modules/catalog/errors";
import type { ProductImageAllowedMime } from "@/modules/catalog/media/constants";
import { resolveMediaRoot } from "@/modules/catalog/media/media-root";

const SAFE_ID = /^[a-zA-Z0-9_-]{8,64}$/;
const SAFE_VERSION = /^[a-f0-9]{8,32}$/;

export function assertSafeStorageId(value: string, label: string): string {
  if (!SAFE_ID.test(value)) {
    throw new CatalogDomainError("VALIDATION", `Invalid ${label}.`);
  }
  return value;
}

export function assertSafeVersionToken(value: string): string {
  if (!SAFE_VERSION.test(value)) {
    throw new CatalogDomainError("VALIDATION", "Invalid media version token.");
  }
  return value;
}

/** First 16 hex chars of a SHA-256 checksum — filesystem-safe content version. */
export function mediaVersionFromChecksum(checksum: string): string {
  const token = checksum.trim().toLowerCase().slice(0, 16);
  return assertSafeVersionToken(token);
}

export function extensionForMime(mime: ProductImageAllowedMime): string {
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
 * Relative DB locator for originals.
 * Unversioned (first upload): products/{productId}/original/{imageId}.{ext}
 * Versioned (replace): products/{productId}/original/{imageId}.{version}.{ext}
 */
export function relativeOriginalPath(
  productId: string,
  imageId: string,
  mime: ProductImageAllowedMime,
  version?: string,
): string {
  assertSafeStorageId(productId, "product id");
  assertSafeStorageId(imageId, "image id");
  const ext = extensionForMime(mime);
  const filename =
    version === undefined
      ? `${imageId}.${ext}`
      : `${imageId}.${assertSafeVersionToken(version)}.${ext}`;
  return path.posix.join("products", productId, "original", filename);
}

/**
 * Relative DB locator for variants.
 * Unversioned: products/{productId}/variants/{imageId}.{format}
 * Versioned: products/{productId}/variants/{imageId}.{version}.{format}
 */
export function relativeVariantPath(
  productId: string,
  imageId: string,
  format: "webp" | "avif",
  version?: string,
): string {
  assertSafeStorageId(productId, "product id");
  assertSafeStorageId(imageId, "image id");
  const filename =
    version === undefined
      ? `${imageId}.${format}`
      : `${imageId}.${assertSafeVersionToken(version)}.${format}`;
  return path.posix.join("products", productId, "variants", filename);
}

/**
 * Resolves a relative media locator under MEDIA_ROOT.
 * Rejects absolute paths, traversal, and escapes outside the root.
 */
export function resolveSafeMediaAbsolutePath(
  relativePath: string,
  mediaRoot = resolveMediaRoot(),
): string {
  if (
    !relativePath ||
    relativePath.includes("\0") ||
    path.isAbsolute(relativePath) ||
    relativePath.includes("\\") ||
    relativePath.split("/").some((segment) => segment === "..")
  ) {
    throw new CatalogDomainError("VALIDATION", "Invalid media path.");
  }

  const absolute = path.resolve(mediaRoot, relativePath);
  const rootWithSep = mediaRoot.endsWith(path.sep)
    ? mediaRoot
    : mediaRoot + path.sep;
  if (absolute !== mediaRoot && !absolute.startsWith(rootWithSep)) {
    throw new CatalogDomainError("VALIDATION", "Invalid media path.");
  }
  return absolute;
}
