import { access, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import {
  createTemplatePreviewItem,
  deleteTemplatePreviewItem,
  ensureAndListHomepageContent,
  ensureDefaultHomepageContent,
  removeHomepageContentImage,
  reorderTemplatePreviewItems,
  resolveHomepageContentImageFile,
  updateHomepageContentItem,
  uploadOrReplaceHomepageContentImage,
} from "@/modules/storefront/homepage-content/content-service";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";
import { resolveStorefrontHomepageContent } from "@/modules/storefront/homepage-content/resolve-storefront-content";

async function makePngBuffer(r: number, g: number, b: number): Promise<Buffer> {
  return sharp({
    create: { width: 80, height: 80, channels: 3, background: { r, g, b } },
  })
    .png()
    .toBuffer();
}

describe("homepage content service (isolated PostgreSQL + MEDIA_ROOT)", () => {
  let prisma: PrismaClient | undefined;
  let mediaRoot = "";
  let previousMediaRoot: string | undefined;
  const actorUserId = "homepage-content-actor-test";

  beforeAll(async () => {
    const created = await createIntegrationTestPrismaClient();
    prisma = created.prisma;
    await seedRolesAndPermissions(prisma);

    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-hp-content-"));
    previousMediaRoot = process.env.MEDIA_ROOT;
    process.env.MEDIA_ROOT = mediaRoot;
  }, 120_000);

  afterAll(async () => {
    if (previousMediaRoot === undefined) {
      delete process.env.MEDIA_ROOT;
    } else {
      process.env.MEDIA_ROOT = previousMediaRoot;
    }
    if (mediaRoot) {
      await rm(mediaRoot, { recursive: true, force: true }).catch(
        () => undefined,
      );
    }
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    if (!prisma) return;
    await prisma.homepageContentItem.deleteMany({});
    await resetIdentityIntegrationFixtures(prisma);
    await prisma.user.upsert({
      where: { id: actorUserId },
      create: { id: actorUserId, email: "hp-content-actor@test.local" },
      update: {},
    });
  });

  it("seeds defaults once idempotently and allows CRUD, upload/replace/remove, reorder, and delete", async () => {
    if (!prisma) throw new Error("Prisma test client not initialized.");

    const first = await ensureAndListHomepageContent(prisma);
    expect(first).toHaveLength(6);

    // Calling ensureDefaultHomepageContent again is idempotent.
    await ensureDefaultHomepageContent(prisma);
    const second = await ensureAndListHomepageContent(prisma);
    expect(second).toHaveLength(6);

    const card = await createTemplatePreviewItem(prisma, {
      actorUserId,
      title: "Chiffon Archive Study",
      tone: "CHAMPAGNE",
    });

    const img1 = await uploadOrReplaceHomepageContentImage(prisma, {
      actorUserId,
      itemId: card.id,
      bytes: await makePngBuffer(247, 243, 237),
      imageAlt: "Chiffon studio look",
    });
    expect(img1.hasImage).toBe(true);
    expect(img1.displayMode).toBe("IMAGE");

    const fileV1 = await resolveHomepageContentImageFile(prisma, {
      itemId: card.id,
      variant: "webp",
      allowPrivate: false,
    });
    await expect(access(fileV1.absolutePath)).resolves.toBeUndefined();

    // Replace image and verify previous version file is removed cleanly.
    const img2 = await uploadOrReplaceHomepageContentImage(prisma, {
      actorUserId,
      itemId: card.id,
      bytes: await makePngBuffer(48, 37, 31),
    });
    expect(img2.adminPreviewPath).not.toBe(img1.adminPreviewPath);
    await expect(access(fileV1.absolutePath)).rejects.toThrow();

    // Disabling hides public image serving while keeping staff preview alive.
    await updateHomepageContentItem(prisma, {
      actorUserId,
      itemId: card.id,
      isEnabled: false,
    });
    await expect(
      resolveHomepageContentImageFile(prisma, {
        itemId: card.id,
        variant: "webp",
        allowPrivate: false,
      }),
    ).rejects.toThrow(HomepageContentDomainError);

    const staffPreview = await resolveHomepageContentImageFile(prisma, {
      itemId: card.id,
      variant: "original",
      allowPrivate: true,
    });
    await expect(access(staffPreview.absolutePath)).resolves.toBeUndefined();

    // Remove image reverts item to PLACEHOLDER and deletes file.
    const cleared = await removeHomepageContentImage(prisma, {
      actorUserId,
      itemId: card.id,
    });
    expect(cleared.hasImage).toBe(false);
    expect(cleared.displayMode).toBe("PLACEHOLDER");
    await expect(access(staffPreview.absolutePath)).rejects.toThrow();

    // Reorder and delete card; deleted card is never resurrected by ensureDefaultHomepageContent.
    const cards = (await ensureAndListHomepageContent(prisma))
      .filter((item) => item.sectionKey === "TEMPLATE_PREVIEW")
      .map((item) => item.id);
    await reorderTemplatePreviewItems(prisma, {
      actorUserId,
      orderedIds: [...cards].reverse(),
    });
    await deleteTemplatePreviewItem(prisma, {
      actorUserId,
      itemId: card.id,
    });

    const resolved = await resolveStorefrontHomepageContent(prisma);
    expect(resolved.templatePreviewItems).toHaveLength(3);
  });
});
