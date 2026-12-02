import { fileTypeFromBuffer } from "file-type";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  PRODUCT_IMAGE_ALLOWED_MIME,
  PRODUCT_IMAGE_MAX_BYTES,
  type ProductImageAllowedMime,
} from "@/modules/catalog/media/constants";

const ALLOWED = new Set<string>(PRODUCT_IMAGE_ALLOWED_MIME);

function looksLikeSvg(buffer: Buffer): boolean {
  const head = buffer
    .subarray(0, Math.min(buffer.byteLength, 256))
    .toString("utf8")
    .trimStart()
    .toLowerCase();
  return head.startsWith("<?xml") || head.startsWith("<svg");
}

/**
 * Validates byte length and magic-byte signature.
 * Does not trust Content-Type or filename extensions.
 */
export async function detectAllowedImageMime(
  buffer: Buffer,
): Promise<ProductImageAllowedMime> {
  if (buffer.byteLength <= 0) {
    throw new CatalogDomainError("VALIDATION", "Empty image file.");
  }
  if (buffer.byteLength > PRODUCT_IMAGE_MAX_BYTES) {
    throw new CatalogDomainError(
      "VALIDATION",
      "Image exceeds the 15 MB size limit.",
    );
  }

  if (looksLikeSvg(buffer)) {
    throw new CatalogDomainError(
      "VALIDATION",
      "SVG images are not supported. Use JPEG, PNG, or WebP.",
    );
  }

  const detected = await fileTypeFromBuffer(buffer);
  if (!detected) {
    throw new CatalogDomainError(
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
    throw new CatalogDomainError(
      "VALIDATION",
      "HEIC images are not supported. Use JPEG, PNG, or WebP.",
    );
  }

  if (detected.mime === "image/svg+xml" || detected.ext === "svg") {
    throw new CatalogDomainError(
      "VALIDATION",
      "SVG images are not supported. Use JPEG, PNG, or WebP.",
    );
  }

  if (!ALLOWED.has(detected.mime)) {
    throw new CatalogDomainError(
      "VALIDATION",
      "Only JPEG, PNG, and WebP images are allowed.",
    );
  }

  return detected.mime as ProductImageAllowedMime;
}
