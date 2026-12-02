import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { HERO_IMAGE_MAX_BYTES } from "@/modules/storefront/hero/constants";
import { detectAllowedHeroImageMime } from "@/modules/storefront/hero/detect";
import { HeroDomainError } from "@/modules/storefront/hero/errors";

async function tinyJpeg(): Promise<Buffer> {
  return sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: 20, g: 20, b: 20 },
    },
  })
    .jpeg()
    .toBuffer();
}

describe("detectAllowedHeroImageMime", () => {
  it("accepts JPEG under the 12 MB hero limit", async () => {
    const bytes = await tinyJpeg();
    await expect(detectAllowedHeroImageMime(bytes)).resolves.toBe("image/jpeg");
  });

  it("rejects buffers larger than 12 MB before magic-byte checks", async () => {
    const huge = Buffer.alloc(HERO_IMAGE_MAX_BYTES + 1, 0xff);
    await expect(detectAllowedHeroImageMime(huge)).rejects.toMatchObject({
      name: "HeroDomainError",
      code: "VALIDATION",
      message: expect.stringContaining("12 MB"),
    } satisfies Partial<HeroDomainError> & { message: unknown });
  });

  it("rejects SVG-looking payloads", async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    await expect(detectAllowedHeroImageMime(svg)).rejects.toBeInstanceOf(
      HeroDomainError,
    );
  });
});
