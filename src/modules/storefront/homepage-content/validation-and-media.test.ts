import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { HOMEPAGE_CONTENT_IMAGE_MAX_BYTES } from "@/modules/storefront/homepage-content/constants";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";
import {
  detectAllowedHomepageContentImageMime,
  processHomepageContentImageBuffer,
} from "@/modules/storefront/homepage-content/media-helpers";
import {
  assertSafeHomepageContentId,
  buildUniqueMediaVersion,
  relativeHomepageContentOriginalPath,
  relativeHomepageContentVariantPath,
  resolveHomepageContentMediaAbsolutePath,
} from "@/modules/storefront/homepage-content/paths";
import {
  normalizeHomepageObjectPosition,
  parseCreateTemplatePreviewInput,
  parseReorderTemplatePreviewInput,
  parseUpdateHomepageContentItemInput,
} from "@/modules/storefront/homepage-content/validation";

async function createSampleImage(format: "png" | "jpeg" | "webp") {
  const base = sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: 247, g: 243, b: 237 },
    },
  });
  return base[format]().toBuffer();
}

describe("homepage content media detection & processing", () => {
  it("accepts real PNG, JPEG, and WebP buffers and encodes WebP + AVIF variants", async () => {
    const [png, jpeg, webp] = await Promise.all([
      createSampleImage("png"),
      createSampleImage("jpeg"),
      createSampleImage("webp"),
    ]);

    expect(await detectAllowedHomepageContentImageMime(png)).toBe("image/png");
    expect(await detectAllowedHomepageContentImageMime(jpeg)).toBe("image/jpeg");
    expect(await detectAllowedHomepageContentImageMime(webp)).toBe("image/webp");

    const processed = await processHomepageContentImageBuffer(png);
    expect(processed.width).toBe(64);
    expect(processed.height).toBe(64);
    expect(processed.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(processed.webp.byteLength).toBeGreaterThan(0);
    expect(processed.avif.byteLength).toBeGreaterThan(0);
  });

  it("rejects empty, SVG, oversized, tiny, and corrupted buffers", async () => {
    await expect(
      detectAllowedHomepageContentImageMime(Buffer.alloc(0)),
    ).rejects.toThrow(HomepageContentDomainError);

    await expect(
      detectAllowedHomepageContentImageMime(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      ),
    ).rejects.toThrow(/SVG/i);

    await expect(
      detectAllowedHomepageContentImageMime(
        Buffer.alloc(HOMEPAGE_CONTENT_IMAGE_MAX_BYTES + 1, 0xff),
      ),
    ).rejects.toThrow(/12 MB/i);

    await expect(
      detectAllowedHomepageContentImageMime(Buffer.from("not an image")),
    ).rejects.toThrow(HomepageContentDomainError);

    const tiny = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    })
      .png()
      .toBuffer();
    await expect(processHomepageContentImageBuffer(tiny)).rejects.toThrow(
      /too small/i,
    );
  });
});

describe("homepage content paths & validation", () => {
  it("builds unique versioned paths and rejects path traversal", () => {
    const id = `hcontent_${"a".repeat(32)}`;
    expect(assertSafeHomepageContentId(id)).toBe(id);
    expect(() => assertSafeHomepageContentId("../evil")).toThrow(
      HomepageContentDomainError,
    );

    const v1 = buildUniqueMediaVersion("0123456789abcdef".repeat(4));
    const v2 = buildUniqueMediaVersion("0123456789abcdef".repeat(4));
    expect(v1).not.toBe(v2);

    const orig = relativeHomepageContentOriginalPath(id, "image/png", v1);
    const webp = relativeHomepageContentVariantPath(id, "webp", v1);
    expect(orig).toBe(`homepage-content/${id}/original/${id}.${v1}.png`);
    expect(webp).toBe(`homepage-content/${id}/variants/${id}.${v1}.webp`);

    expect(() =>
      resolveHomepageContentMediaAbsolutePath("../../etc/passwd", "/srv/media"),
    ).toThrow(HomepageContentDomainError);
  });

  it("validates focal points, template card creation, updates, and reorders", () => {
    expect(normalizeHomepageObjectPosition(" 50%  25% ")).toBe("50% 25%");
    expect(normalizeHomepageObjectPosition("CENTER")).toBe("center");
    expect(() => normalizeHomepageObjectPosition("150% 50%")).toThrow(
      HomepageContentDomainError,
    );
    expect(() =>
      normalizeHomepageObjectPosition("50%; background:url(javascript:alert(1))"),
    ).toThrow(HomepageContentDomainError);

    const created = parseCreateTemplatePreviewInput({
      title: "  Formal Panel Study  ",
      tone: "ESPRESSO",
    });
    expect(created.title).toBe("Formal Panel Study");
    expect(created.tone).toBe("ESPRESSO");

    expect(() => parseCreateTemplatePreviewInput({ title: "   " })).toThrow(
      HomepageContentDomainError,
    );

    const updated = parseUpdateHomepageContentItemInput({
      itemId: "hcontent_test",
      supportingText: "Embroidery with intention.\nLuxury without noise.",
      displayMode: "PLACEHOLDER",
      tone: "ESPRESSO",
    });
    expect(updated.supportingText).toBe(
      "Embroidery with intention.\nLuxury without noise.",
    );

    expect(() =>
      parseReorderTemplatePreviewInput({ orderedIds: [] }),
    ).toThrow(HomepageContentDomainError);
  });
});
