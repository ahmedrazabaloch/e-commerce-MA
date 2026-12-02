import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  PRODUCT_IMAGE_MAX_DIMENSION,
  PRODUCT_IMAGE_MIN_DIMENSION,
} from "@/modules/catalog/media/constants";
import { processProductImageBuffer } from "@/modules/catalog/media/process";

async function solid(width: number, height: number): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 10, g: 20, b: 30 },
    },
  })
    .jpeg()
    .toBuffer();
}

describe("processProductImageBuffer", () => {
  it("generates WebP and AVIF variants for a valid image", async () => {
    const original = await solid(96, 64);
    const processed = await processProductImageBuffer(original);
    expect(processed.width).toBe(96);
    expect(processed.height).toBe(64);
    expect(processed.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(processed.webp.byteLength).toBeGreaterThan(0);
    expect(processed.avif.byteLength).toBeGreaterThan(0);
  });

  it("rejects malformed image payloads", async () => {
    // Valid JPEG SOI marker but truncated / invalid payload.
    const malformed = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    await expect(processProductImageBuffer(malformed)).rejects.toBeInstanceOf(
      CatalogDomainError,
    );
  });

  it("rejects images below the minimum dimension", async () => {
    const tiny = await solid(
      PRODUCT_IMAGE_MIN_DIMENSION - 1,
      PRODUCT_IMAGE_MIN_DIMENSION - 1,
    );
    await expect(processProductImageBuffer(tiny)).rejects.toThrow(
      /too small|invalid/i,
    );
  });

  it("rejects images above the maximum dimension", async () => {
    // Metadata-only path uses decoded width/height; build just over the cap.
    const wide = await solid(PRODUCT_IMAGE_MAX_DIMENSION + 1, 64);
    await expect(processProductImageBuffer(wide)).rejects.toThrow(
      /maximum|exceed/i,
    );
  }, 60_000);

  it("strips EXIF/GPS metadata from generated WebP and AVIF variants", async () => {
    const withExif = await sharp({
      create: {
        width: 64,
        height: 64,
        channels: 3,
        background: { r: 1, g: 2, b: 3 },
      },
    })
      .jpeg()
      .withMetadata({
        exif: {
          IFD0: {
            Copyright: "secret-owner",
            SoftWare: "media-test-gps-proxy",
          },
        },
      })
      .toBuffer();

    const inputMeta = await sharp(withExif).metadata();
    expect(inputMeta.exif).toBeTruthy();
    // Confirm sensitive EXIF payload is present before processing.
    expect(Buffer.from(inputMeta.exif!).toString("latin1")).toMatch(
      /secret-owner|media-test-gps-proxy/i,
    );

    const processed = await processProductImageBuffer(withExif);
    const webpMeta = await sharp(processed.webp).metadata();
    const avifMeta = await sharp(processed.avif).metadata();
    expect(webpMeta.exif).toBeUndefined();
    expect(avifMeta.exif).toBeUndefined();
  });
});
