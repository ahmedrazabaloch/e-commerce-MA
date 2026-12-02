import { createHash } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import sharp from "sharp";
import {
  HOMEPAGE_CONTENT_ALLOWED_MIME,
  HOMEPAGE_CONTENT_IMAGE_MAX_BYTES,
  HOMEPAGE_CONTENT_IMAGE_MAX_DIMENSION,
  HOMEPAGE_CONTENT_IMAGE_MAX_PIXELS,
  HOMEPAGE_CONTENT_IMAGE_MIN_DIMENSION,
  type HomepageContentImageAllowedMime,
} from "@/modules/storefront/homepage-content/constants";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";

const ALLOWED = new Set<string>(HOMEPAGE_CONTENT_ALLOWED_MIME);

export type ProcessedHomepageContentImage = {
  width: number;
  height: number;
  checksum: string;
  webp: Buffer;
  avif: Buffer;
};

function looksLikeSvg(buffer: Buffer): boolean {
  const head = buffer
    .subarray(0, Math.min(buffer.byteLength, 256))
    .toString("utf8")
    .trimStart()
    .toLowerCase();
  return head.startsWith("<?xml") || head.startsWith("<svg");
}

/**
 * Validates byte length and magic-byte signature for homepage content images.
 * Never trusts client-supplied Content-Type or filename extensions.
 */
export async function detectAllowedHomepageContentImageMime(
  buffer: Buffer,
): Promise<HomepageContentImageAllowedMime> {
  if (buffer.byteLength <= 0) {
    throw new HomepageContentDomainError("VALIDATION", "Empty image file.");
  }
  if (buffer.byteLength > HOMEPAGE_CONTENT_IMAGE_MAX_BYTES) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Image exceeds the 12 MB size limit.",
    );
  }
  if (looksLikeSvg(buffer)) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "SVG images are not supported. Use JPEG, PNG, or WebP.",
    );
  }

  const detected = await fileTypeFromBuffer(buffer);
  if (!detected) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Unrecognized or unsupported image file.",
    );
  }

  if (
    detected.mime === "image/heic" ||
    detected.mime === "image/heif" ||
    detected.ext === "heic" ||
    detected.ext === "heif"
  ) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "HEIC images are not supported. Use JPEG, PNG, or WebP.",
    );
  }

  if (detected.mime === "image/svg+xml" || detected.ext === "svg") {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "SVG images are not supported. Use JPEG, PNG, or WebP.",
    );
  }

  if (!ALLOWED.has(detected.mime)) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Only JPEG, PNG, and WebP images are allowed.",
    );
  }

  return detected.mime as HomepageContentImageAllowedMime;
}

function assertSafeDimensions(width: number, height: number): void {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < HOMEPAGE_CONTENT_IMAGE_MIN_DIMENSION ||
    height < HOMEPAGE_CONTENT_IMAGE_MIN_DIMENSION
  ) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Image dimensions are too small or invalid.",
    );
  }
  if (
    width > HOMEPAGE_CONTENT_IMAGE_MAX_DIMENSION ||
    height > HOMEPAGE_CONTENT_IMAGE_MAX_DIMENSION
  ) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Image dimensions exceed the allowed maximum.",
    );
  }
  if (width * height > HOMEPAGE_CONTENT_IMAGE_MAX_PIXELS) {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Image pixel count exceeds the safety limit.",
    );
  }
}

/**
 * Decodes raster image, strips EXIF/orientation via `.rotate()`,
 * and generates WebP + AVIF variants in memory.
 */
export async function processHomepageContentImageBuffer(
  original: Buffer,
): Promise<ProcessedHomepageContentImage> {
  let metadata;
  try {
    metadata = await sharp(original, {
      limitInputPixels: HOMEPAGE_CONTENT_IMAGE_MAX_PIXELS,
      sequentialRead: true,
    }).metadata();
  } catch {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Image could not be decoded. The file may be malformed.",
    );
  }

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  assertSafeDimensions(width, height);

  const pipeline = sharp(original, {
    limitInputPixels: HOMEPAGE_CONTENT_IMAGE_MAX_PIXELS,
    sequentialRead: true,
  }).rotate();

  let webp: Buffer;
  let avif: Buffer;
  try {
    webp = await pipeline.clone().webp({ quality: 82, effort: 4 }).toBuffer();
    avif = await pipeline.clone().avif({ quality: 55, effort: 4 }).toBuffer();
  } catch {
    throw new HomepageContentDomainError(
      "VALIDATION",
      "Failed to generate optimized image variants.",
    );
  }

  const checksum = createHash("sha256").update(original).digest("hex");

  return { width, height, checksum, webp, avif };
}
