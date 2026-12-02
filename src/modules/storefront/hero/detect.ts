import { fileTypeFromBuffer } from "file-type";
import {
  HERO_IMAGE_ALLOWED_MIME,
  HERO_IMAGE_MAX_BYTES,
  type HeroImageAllowedMime,
} from "@/modules/storefront/hero/constants";
import { HeroDomainError } from "@/modules/storefront/hero/errors";

const ALLOWED = new Set<string>(HERO_IMAGE_ALLOWED_MIME);

function looksLikeSvg(buffer: Buffer): boolean {
  const head = buffer
    .subarray(0, Math.min(buffer.byteLength, 256))
    .toString("utf8")
    .trimStart()
    .toLowerCase();
  return head.startsWith("<?xml") || head.startsWith("<svg");
}

/**
 * Validates byte length and magic-byte signature for hero uploads.
 * Does not trust Content-Type or filename extensions.
 * Independent of product image 15 MB limit (hero max is 12 MB).
 */
export async function detectAllowedHeroImageMime(
  buffer: Buffer,
): Promise<HeroImageAllowedMime> {
  if (buffer.byteLength <= 0) {
    throw new HeroDomainError("VALIDATION", "Empty image file.");
  }
  if (buffer.byteLength > HERO_IMAGE_MAX_BYTES) {
    throw new HeroDomainError(
      "VALIDATION",
      "Image exceeds the 12 MB hero size limit.",
    );
  }

  if (looksLikeSvg(buffer)) {
    throw new HeroDomainError(
      "VALIDATION",
      "SVG images are not supported. Use JPEG, PNG, or WebP.",
    );
  }

  const detected = await fileTypeFromBuffer(buffer);
  if (!detected) {
    throw new HeroDomainError(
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
    throw new HeroDomainError(
      "VALIDATION",
      "HEIC images are not supported. Use JPEG, PNG, or WebP.",
    );
  }

  if (detected.mime === "image/svg+xml" || detected.ext === "svg") {
    throw new HeroDomainError(
      "VALIDATION",
      "SVG images are not supported. Use JPEG, PNG, or WebP.",
    );
  }

  if (!ALLOWED.has(detected.mime)) {
    throw new HeroDomainError(
      "VALIDATION",
      "Only JPEG, PNG, and WebP images are allowed.",
    );
  }

  return detected.mime as HeroImageAllowedMime;
}
