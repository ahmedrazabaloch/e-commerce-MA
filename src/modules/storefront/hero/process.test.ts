import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { processHeroImageBuffer } from "@/modules/storefront/hero/process";
import { HeroDomainError } from "@/modules/storefront/hero/errors";

describe("processHeroImageBuffer", () => {
  it("generates webp and avif variants with checksum", async () => {
    const original = await sharp({
      create: {
        width: 128,
        height: 96,
        channels: 3,
        background: { r: 40, g: 30, b: 20 },
      },
    })
      .png()
      .toBuffer();

    const processed = await processHeroImageBuffer(original);
    expect(processed.width).toBe(128);
    expect(processed.height).toBe(96);
    expect(processed.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(processed.webp.byteLength).toBeGreaterThan(0);
    expect(processed.avif.byteLength).toBeGreaterThan(0);
  });

  it("rejects undersized images", async () => {
    const tiny = await sharp({
      create: {
        width: 8,
        height: 8,
        channels: 3,
        background: { r: 0, g: 0, b: 0 },
      },
    })
      .png()
      .toBuffer();

    await expect(processHeroImageBuffer(tiny)).rejects.toBeInstanceOf(
      HeroDomainError,
    );
  });
});
