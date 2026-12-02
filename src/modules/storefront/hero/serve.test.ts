import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeroDomainError } from "@/modules/storefront/hero/errors";
import { serveHeroImageResponse } from "@/modules/storefront/hero/serve";

const TEST_SLIDE_ID = `hero_${"c".repeat(32)}`;

function makeHeroPrisma(overrides: Record<string, unknown> | null = {}) {
  return {
    homepageHeroSlide: {
      findUnique: vi.fn().mockResolvedValue(
        overrides === null
          ? null
          : {
              id: TEST_SLIDE_ID,
              status: "PUBLISHED",
              isEnabled: true,
              desktopOriginalPath: `hero/${TEST_SLIDE_ID}/desktop/original/${TEST_SLIDE_ID}.jpg`,
              desktopOriginalMime: "image/jpeg",
              desktopWebpPath: `hero/${TEST_SLIDE_ID}/desktop/variants/${TEST_SLIDE_ID}.webp`,
              desktopAvifPath: `hero/${TEST_SLIDE_ID}/desktop/variants/${TEST_SLIDE_ID}.avif`,
              mobileOriginalPath: `hero/${TEST_SLIDE_ID}/mobile/original/${TEST_SLIDE_ID}.jpg`,
              mobileOriginalMime: "image/jpeg",
              mobileWebpPath: `hero/${TEST_SLIDE_ID}/mobile/variants/${TEST_SLIDE_ID}.webp`,
              mobileAvifPath: `hero/${TEST_SLIDE_ID}/mobile/variants/${TEST_SLIDE_ID}.avif`,
              ...overrides,
            },
      ),
    },
  };
}

describe("serveHeroImageResponse", () => {
  let mediaRoot: string;
  let previousMediaRoot: string | undefined;

  afterEach(async () => {
    if (previousMediaRoot === undefined) {
      delete process.env.MEDIA_ROOT;
    } else {
      process.env.MEDIA_ROOT = previousMediaRoot;
    }
    if (mediaRoot) {
      await rm(mediaRoot, { recursive: true, force: true });
    }
  });

  it("downscales oversized legacy CMS desktop variants cleanly on serve without changing DB records", async () => {
    previousMediaRoot = process.env.MEDIA_ROOT;
    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-hero-serve-"));
    process.env.MEDIA_ROOT = mediaRoot;

    // Create an uncompressed/noisy 3000x2000 WebP > 250 KiB to simulate oversized legacy upload
    const width = 3000;
    const height = 2000;
    const rawPixels = Buffer.alloc(width * height * 3);
    for (let i = 0; i < rawPixels.length; i += 3) {
      rawPixels[i] = (i * 13) % 256;
      rawPixels[i + 1] = (i * 29) % 256;
      rawPixels[i + 2] = (i * 47) % 256;
    }
    const oversizedWebp = await sharp(rawPixels, {
      raw: { width, height, channels: 3 },
    })
      .webp({ lossless: false, quality: 98 })
      .toBuffer();

    expect(oversizedWebp.byteLength).toBeGreaterThan(250 * 1024);

    const variantPath = `hero/${TEST_SLIDE_ID}/desktop/variants/${TEST_SLIDE_ID}.webp`;
    const absolute = path.join(mediaRoot, ...variantPath.split("/"));
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, oversizedWebp);

    const response = await serveHeroImageResponse(makeHeroPrisma() as never, {
      slideId: TEST_SLIDE_ID,
      slot: "desktop",
      variant: "webp",
      allowPrivate: false,
      cacheControl: "public, max-age=60, stale-while-revalidate=30",
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/webp");
    const servedBuffer = Buffer.from(await response.arrayBuffer());
    const meta = await sharp(servedBuffer).metadata();
    expect(meta.width).toBe(1920);
    expect(meta.height).toBe(1280);
    expect(servedBuffer.byteLength).toBeLessThan(oversizedWebp.byteLength);
  });

  it("rejects unpublished slides with NOT_FOUND when allowPrivate is false", async () => {
    previousMediaRoot = process.env.MEDIA_ROOT;
    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-hero-priv-"));
    process.env.MEDIA_ROOT = mediaRoot;

    await expect(
      serveHeroImageResponse(makeHeroPrisma({ status: "DRAFT" }) as never, {
        slideId: TEST_SLIDE_ID,
        slot: "desktop",
        variant: "webp",
        allowPrivate: false,
        cacheControl: "public, max-age=60",
      }),
    ).rejects.toMatchObject({
      name: "HeroDomainError",
      code: "NOT_FOUND",
    } satisfies Partial<HeroDomainError>);
  });
});
