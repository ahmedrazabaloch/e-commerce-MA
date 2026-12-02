import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { resolveStorefrontHomepageContent } from "@/modules/storefront/homepage-content/resolve-storefront-content";

describe("resolveStorefrontHomepageContent", () => {
  it("falls back to static branded defaults with schemaReady=false when table is missing (P2021)", async () => {
    const prisma = {
      homepageContentItem: {
        findMany: vi.fn().mockRejectedValue({
          code: "P2021",
          message: 'The table "public.HomepageContentItem" does not exist.',
        }),
      },
    } as unknown as PrismaClient;

    const result = await resolveStorefrontHomepageContent(prisma);

    expect(result.schemaReady).toBe(false);
    expect(result.source).toBe("static");
    expect(result.justFromAtelier.tone).toBe("CHAMPAGNE");
    expect(result.justFromAtelier.title).toBe("Coming Soon");
    expect(result.templatePreviewItems.map((item) => item.title)).toEqual([
      "Editorial Kaftan Study",
      "Formal Panel Study",
      "Bridal Veil Study",
    ]);
    expect(result.templatePreviewItems.map((item) => item.tone)).toEqual([
      "IVORY",
      "ESPRESSO",
      "IVORY",
    ]);
    expect(result.privateAppointments.eyebrow).toBe("The Atelier");
    expect(result.brandIntroduction.tone).toBe("ESPRESSO");
    expect(result.brandIntroduction.supportingText).toBe(
      "Embroidery with intention.\nLuxury without noise.",
    );
  });

  it("falls back to static branded defaults with schemaReady=true when table is empty", async () => {
    const prisma = {
      homepageContentItem: {
        findMany: vi.fn().mockResolvedValue([]),
      },
    } as unknown as PrismaClient;

    const result = await resolveStorefrontHomepageContent(prisma);
    expect(result.schemaReady).toBe(true);
    expect(result.source).toBe("static");
    expect(result.templatePreviewItems).toHaveLength(3);
  });

  it("respects database rows, excludes disabled template cards, and builds image URLs only when enabled + IMAGE", async () => {
    const updatedAt = new Date("2026-12-01T12:00:00.000Z");
    const prisma = {
      homepageContentItem: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "hcontent_atelier",
            sectionKey: "JUST_FROM_ATELIER",
            slotKey: "just-from-atelier-banner",
            sortOrder: 0,
            isEnabled: true,
            displayMode: "IMAGE",
            tone: "CHAMPAGNE",
            eyebrow: "Just from the Atelier",
            title: "Winter Showcase",
            description: "Photographed in Karachi.",
            supportingText: null,
            imageAlt: "Atelier winter showcase",
            imageObjectPosition: "50% 40%",
            imageOriginalPath: "homepage-content/hcontent_atelier/original/a.jpg",
            imageOriginalMime: "image/jpeg",
            imageOriginalBytes: 12000,
            imageWidth: 1600,
            imageHeight: 900,
            imageChecksum: "abc",
            imageWebpPath: "homepage-content/hcontent_atelier/variants/a.webp",
            imageAvifPath: "homepage-content/hcontent_atelier/variants/a.avif",
            createdAt: updatedAt,
            updatedAt,
          },
          {
            id: "hcontent_card_disabled",
            sectionKey: "TEMPLATE_PREVIEW",
            slotKey: null,
            sortOrder: 0,
            isEnabled: false,
            displayMode: "PLACEHOLDER",
            tone: "IVORY",
            eyebrow: "Study",
            title: "Hidden Study",
            description: null,
            supportingText: null,
            imageAlt: null,
            imageObjectPosition: "50% 50%",
            imageOriginalPath: null,
            imageOriginalMime: null,
            imageOriginalBytes: null,
            imageWidth: null,
            imageHeight: null,
            imageChecksum: null,
            imageWebpPath: null,
            imageAvifPath: null,
            createdAt: updatedAt,
            updatedAt,
          },
        ]),
      },
    } as unknown as PrismaClient;

    const result = await resolveStorefrontHomepageContent(prisma);
    expect(result.source).toBe("database");
    expect(result.justFromAtelier.displayMode).toBe("IMAGE");
    expect(result.justFromAtelier.srcWebp).toContain(
      "/api/media/homepage-content/hcontent_atelier/webp",
    );
    expect(result.justFromAtelier.srcAvif).toContain(
      "/api/media/homepage-content/hcontent_atelier/avif",
    );
    // Disabled template card must never resurrect static template defaults.
    expect(result.templatePreviewItems).toEqual([]);
  });

  it("rethrows unexpected database errors without masking incidents", async () => {
    const prisma = {
      homepageContentItem: {
        findMany: vi.fn().mockRejectedValue(new Error("ECONNREFUSED")),
      },
    } as unknown as PrismaClient;

    await expect(resolveStorefrontHomepageContent(prisma)).rejects.toThrow(
      "ECONNREFUSED",
    );
  });
});
