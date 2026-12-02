import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { CatalogDomainError } from "@/modules/catalog/errors";
import { PRODUCT_IMAGE_MAX_BYTES } from "@/modules/catalog/media/constants";
import { detectAllowedImageMime } from "@/modules/catalog/media/detect";

async function tinyJpeg(): Promise<Buffer> {
  return sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: 200, g: 160, b: 120 },
    },
  })
    .jpeg()
    .toBuffer();
}

describe("detectAllowedImageMime", () => {
  it("accepts JPEG, PNG, and WebP signatures", async () => {
    const jpeg = await tinyJpeg();
    const png = await sharp(jpeg).png().toBuffer();
    const webp = await sharp(jpeg).webp().toBuffer();
    await expect(detectAllowedImageMime(jpeg)).resolves.toBe("image/jpeg");
    await expect(detectAllowedImageMime(png)).resolves.toBe("image/png");
    await expect(detectAllowedImageMime(webp)).resolves.toBe("image/webp");
  });

  it("rejects spoofed extension-like payloads without a real signature", async () => {
    const spoof = Buffer.from("not-an-image-but-named.jpg");
    await expect(detectAllowedImageMime(spoof)).rejects.toBeInstanceOf(
      CatalogDomainError,
    );
  });

  it("rejects HEIC signatures", async () => {
    // Minimal ftyp box advertising heic brand (not a full image).
    const heic = Buffer.from([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63,
      0x00, 0x00, 0x00, 0x00, 0x6d, 0x69, 0x66, 0x31, 0x68, 0x65, 0x69, 0x63,
    ]);
    await expect(detectAllowedImageMime(heic)).rejects.toThrow(/HEIC/i);
  });

  it("rejects oversized buffers before decoding", async () => {
    const huge = Buffer.alloc(PRODUCT_IMAGE_MAX_BYTES + 1, 0xff);
    await expect(detectAllowedImageMime(huge)).rejects.toThrow(/15 MB/i);
  });

  it("rejects SVG payloads", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>',
      "utf8",
    );
    await expect(detectAllowedImageMime(svg)).rejects.toThrow(/SVG/i);

    const xmlSvg = Buffer.from(
      '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>',
      "utf8",
    );
    await expect(detectAllowedImageMime(xmlSvg)).rejects.toThrow(/SVG/i);
  });
});
