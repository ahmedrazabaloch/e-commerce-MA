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

  it("caps uploaded desktop and mobile variants to responsive viewport bounds", async () => {
    const wideDesktop = await sharp({
      create: {
        width: 2400,
        height: 1600,
        channels: 3,
        background: { r: 30, g: 45, b: 40 },
      },
    })
      .png()
      .toBuffer();
    const processedDesktop = await processHeroImageBuffer(wideDesktop, {
      slot: "desktop",
    });
    const desktopMeta = await sharp(processedDesktop.webp).metadata();
    expect(desktopMeta.width).toBe(1920);
    expect(desktopMeta.height).toBe(1280);

    const tallMobile = await sharp({
      create: {
        width: 1600,
        height: 2400,
        channels: 3,
        background: { r: 60, g: 35, b: 25 },
      },
    })
      .png()
      .toBuffer();
    const processedMobile = await processHeroImageBuffer(tallMobile, {
      slot: "mobile",
    });
    const mobileMeta = await sharp(processedMobile.webp).metadata();
    expect(mobileMeta.width).toBe(1080);
    expect(mobileMeta.height).toBe(1620);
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
