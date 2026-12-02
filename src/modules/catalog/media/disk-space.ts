import { mkdir, statfs } from "node:fs/promises";
import { CatalogDomainError } from "@/modules/catalog/errors";
import { resolveMediaRoot } from "@/modules/catalog/media/media-root";

/** Extra headroom beyond original×4 for temp/staging copies. */
export const MEDIA_DISK_FIXED_MARGIN_BYTES = 8 * 1024 * 1024;

/**
 * Required free bytes for one image upload/replace (original + variants + staging).
 */
export function requiredFreeBytesForImageUpload(originalBytes: number): number {
  const safeOriginal = Math.max(0, originalBytes);
  return safeOriginal * 4 + MEDIA_DISK_FIXED_MARGIN_BYTES;
}

export function isEnospcError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code =
    "code" in error ? String((error as { code?: unknown }).code) : "";
  return code === "ENOSPC";
}

export function mapFilesystemWriteError(error: unknown): never {
  if (isEnospcError(error)) {
    throw new CatalogDomainError(
      "CONFLICT",
      "Insufficient disk space to store product images.",
    );
  }
  throw error;
}

/**
 * Ensures MEDIA_ROOT has enough free space before processing a large image.
 */
export async function assertMediaDiskSpace(
  originalBytes: number,
  mediaRoot = resolveMediaRoot(),
): Promise<void> {
  const required = requiredFreeBytesForImageUpload(originalBytes);
  await mkdir(mediaRoot, { recursive: true });
  let freeBytes: number;
  try {
    const stats = await statfs(mediaRoot);
    freeBytes = Number(stats.bavail) * Number(stats.bsize);
  } catch (error: unknown) {
    // Some environments may not support statfs; fail open for space check only.
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: string }).code === "ENOTSUP"
    ) {
      return;
    }
    throw error;
  }

  if (!Number.isFinite(freeBytes) || freeBytes < required) {
    throw new CatalogDomainError(
      "CONFLICT",
      "Insufficient disk space to store product images.",
    );
  }
}
