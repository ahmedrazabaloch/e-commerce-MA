import { createHash } from "node:crypto";
import sharp from "sharp";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  PRODUCT_IMAGE_MAX_DIMENSION,
  PRODUCT_IMAGE_MAX_PIXELS,
  PRODUCT_IMAGE_MIN_DIMENSION,
} from "@/modules/catalog/media/constants";

export type ProcessedProductImage = {
  width: number;
  height: number;
  checksum: string;
  webp: Buffer;
  avif: Buffer;
};

function assertSafeDimensions(width: number, height: number): void {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width < PRODUCT_IMAGE_MIN_DIMENSION ||
    height < PRODUCT_IMAGE_MIN_DIMENSION
  ) {
    throw new CatalogDomainError(
      "VALIDATION",
      "Image dimensions are too small or invalid.",
    );
  }
  if (
    width > PRODUCT_IMAGE_MAX_DIMENSION ||
    height > PRODUCT_IMAGE_MAX_DIMENSION
  ) {
    throw new CatalogDomainError(
      "VALIDATION",
      "Image dimensions exceed the allowed maximum.",
    );
  }
  if (width * height > PRODUCT_IMAGE_MAX_PIXELS) {
    throw new CatalogDomainError(
      "VALIDATION",
      "Image pixel count exceeds the safety limit.",
    );
  }
}

/**
 * Validates decoded image metadata and generates WebP + AVIF variants.
 * Normalizes orientation. Original buffer is never mutated on disk by this step.
 */
export async function processProductImageBuffer(
  original: Buffer,
): Promise<ProcessedProductImage> {
  let metadata;
  try {
    metadata = await sharp(original, {
      limitInputPixels: PRODUCT_IMAGE_MAX_PIXELS,
      sequentialRead: true,
    }).metadata();
  } catch {
    throw new CatalogDomainError(
      "VALIDATION",
      "Image could not be decoded. The file may be malformed.",
    );
  }

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  assertSafeDimensions(width, height);

  const pipeline = sharp(original, {
    limitInputPixels: PRODUCT_IMAGE_MAX_PIXELS,
    sequentialRead: true,
  }).rotate();

  let webp: Buffer;
  let avif: Buffer;
  try {
    webp = await pipeline.clone().webp({ quality: 82, effort: 4 }).toBuffer();
    avif = await pipeline.clone().avif({ quality: 55, effort: 4 }).toBuffer();
  } catch {
    throw new CatalogDomainError(
      "VALIDATION",
      "Failed to generate optimized image variants.",
    );
  }

  const checksum = createHash("sha256").update(original).digest("hex");

  return { width, height, checksum, webp, avif };
}
