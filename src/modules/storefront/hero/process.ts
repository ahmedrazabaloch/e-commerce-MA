import { createHash } from "node:crypto";
import sharp from "sharp";
import {
  HERO_IMAGE_MAX_DIMENSION,
  HERO_IMAGE_MAX_PIXELS,
  HERO_IMAGE_MIN_DIMENSION,
  type HeroImageSlot,
} from "@/modules/storefront/hero/constants";
import { HeroDomainError } from "@/modules/storefront/hero/errors";

export const HERO_SLOT_MAX_WIDTH: Record<HeroImageSlot, number> = {
  desktop: 1920,
  mobile: 1080,
};

export type ProcessedHeroImage = {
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
    width < HERO_IMAGE_MIN_DIMENSION ||
    height < HERO_IMAGE_MIN_DIMENSION
  ) {
    throw new HeroDomainError(
      "VALIDATION",
      "Image dimensions are too small or invalid.",
    );
  }
  if (width > HERO_IMAGE_MAX_DIMENSION || height > HERO_IMAGE_MAX_DIMENSION) {
    throw new HeroDomainError(
      "VALIDATION",
      "Image dimensions exceed the allowed maximum.",
    );
  }
  if (width * height > HERO_IMAGE_MAX_PIXELS) {
    throw new HeroDomainError(
      "VALIDATION",
      "Image pixel count exceeds the safety limit.",
    );
  }
}

/**
 * Resizes an image pipeline proportionally to fit the responsive viewport cap
 * without upscaling small inputs, then encodes to WebP or AVIF.
 */
export async function encodeResponsiveHeroVariant(
  input: Buffer | string,
  slot: HeroImageSlot,
  format: "webp" | "avif",
): Promise<Buffer> {
  const maxWidth = HERO_SLOT_MAX_WIDTH[slot];
  const pipeline = sharp(input, {
    limitInputPixels: HERO_IMAGE_MAX_PIXELS,
    sequentialRead: true,
  })
    .rotate()
    .resize({
      width: maxWidth,
      height: 1920,
      fit: "inside",
      withoutEnlargement: true,
    });

  return format === "webp"
    ? pipeline.webp({ quality: 80, effort: 4 }).toBuffer()
    : pipeline.avif({ quality: 52, effort: 4 }).toBuffer();
}

/**
 * Validates decoded hero image metadata and generates responsive WebP + AVIF variants.
 * Does not modify the product image processing module.
 */
export async function processHeroImageBuffer(
  original: Buffer,
  options?: { slot?: HeroImageSlot },
): Promise<ProcessedHeroImage> {
  let metadata;
  try {
    metadata = await sharp(original, {
      limitInputPixels: HERO_IMAGE_MAX_PIXELS,
      sequentialRead: true,
    }).metadata();
  } catch {
    throw new HeroDomainError(
      "VALIDATION",
      "Image could not be decoded. The file may be malformed.",
    );
  }

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  assertSafeDimensions(width, height);

  const slot = options?.slot ?? "desktop";

  let webp: Buffer;
  let avif: Buffer;
  try {
    webp = await encodeResponsiveHeroVariant(original, slot, "webp");
    avif = await encodeResponsiveHeroVariant(original, slot, "avif");
  } catch {
    throw new HeroDomainError(
      "VALIDATION",
      "Failed to generate optimized image variants.",
    );
  }

  const checksum = createHash("sha256").update(original).digest("hex");

  return { width, height, checksum, webp, avif };
}
