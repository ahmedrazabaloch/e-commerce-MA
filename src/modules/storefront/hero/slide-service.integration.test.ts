import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import sharp from "sharp";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import {
  createHomepageHeroSlide,
  deleteHomepageHeroSlide,
  getPublishedHeroSlides,
  publishHomepageHeroSlide,
  resolveHeroImageFile,
  uploadOrReplaceHeroSlot,
} from "@/modules/storefront/hero/slide-service";
import { HeroDomainError } from "@/modules/storefront/hero/errors";

describe("homepage hero slide-service (isolated integration)", () => {
  let prisma: PrismaClient;
  let mediaRoot: string;
  let previousMediaRoot: string | undefined;
  const actorUserId = "hero-actor-test-user";

  beforeAll(async () => {
    const created = await createIntegrationTestPrismaClient();
    prisma = created.prisma;
    await seedRolesAndPermissions(prisma);

    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-hero-media-"));
    previousMediaRoot = process.env.MEDIA_ROOT;
    process.env.MEDIA_ROOT = mediaRoot;
  }, 120_000);

  afterAll(async () => {
    if (previousMediaRoot === undefined) {
      delete process.env.MEDIA_ROOT;
    } else {
      process.env.MEDIA_ROOT = previousMediaRoot;
    }
    await rm(mediaRoot, { recursive: true, force: true }).catch(
      () => undefined,
    );
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    await prisma.homepageHeroSlide.deleteMany({});
    await resetIdentityIntegrationFixtures(prisma);
    await prisma.user.upsert({
      where: { id: actorUserId },
      create: {
        id: actorUserId,
        email: "hero-actor@example.com",
        emailVerified: new Date(),
      },
      update: {},
    });
  });

  async function jpegBytes(width: number, height: number): Promise<Buffer> {
    return sharp({
      create: {
        width,
        height,
        channels: 3,
        background: { r: 90, g: 70, b: 50 },
      },
    })
      .jpeg()
      .toBuffer();
  }

  it("blocks publish until both slots exist and keeps drafts off the public list", async () => {
    const slide = await createHomepageHeroSlide(prisma, {
      actorUserId,
      alt: "Test slide",
      desktopObjectPosition: "70% 40%",
      mobileObjectPosition: "60% 20%",
    });

    await expect(
      publishHomepageHeroSlide(prisma, {
        slideId: slide.id,
        actorUserId,
      }),
    ).rejects.toBeInstanceOf(HeroDomainError);

    await uploadOrReplaceHeroSlot(prisma, {
      slideId: slide.id,
      slot: "desktop",
      actorUserId,
      bytes: await jpegBytes(640, 360),
    });

    await expect(
      publishHomepageHeroSlide(prisma, {
        slideId: slide.id,
        actorUserId,
      }),
    ).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    expect(await getPublishedHeroSlides(prisma)).toEqual([]);

    await uploadOrReplaceHeroSlot(prisma, {
      slideId: slide.id,
      slot: "mobile",
      actorUserId,
      bytes: await jpegBytes(360, 640),
    });

    const published = await publishHomepageHeroSlide(prisma, {
      slideId: slide.id,
      actorUserId,
    });
    expect(published.status).toBe("PUBLISHED");

    const publicSlides = await getPublishedHeroSlides(prisma);
    expect(publicSlides).toHaveLength(1);
    expect(publicSlides[0]?.desktopSrc).toContain(
      `/api/media/hero/${slide.id}/desktop/webp`,
    );
  });

  it("denies public resolve for draft and disabled slides", async () => {
    const slide = await createHomepageHeroSlide(prisma, { actorUserId });
    await uploadOrReplaceHeroSlot(prisma, {
      slideId: slide.id,
      slot: "desktop",
      actorUserId,
      bytes: await jpegBytes(320, 180),
    });
    await uploadOrReplaceHeroSlot(prisma, {
      slideId: slide.id,
      slot: "mobile",
      actorUserId,
      bytes: await jpegBytes(180, 320),
    });

    await expect(
      resolveHeroImageFile(prisma, {
        slideId: slide.id,
        slot: "desktop",
        variant: "webp",
        allowPrivate: false,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await publishHomepageHeroSlide(prisma, {
      slideId: slide.id,
      actorUserId,
    });

    await prisma.homepageHeroSlide.update({
      where: { id: slide.id },
      data: { isEnabled: false },
    });

    await expect(
      resolveHeroImageFile(prisma, {
        slideId: slide.id,
        slot: "desktop",
        variant: "webp",
        allowPrivate: false,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Admin/private resolve still works for previews.
    const privateFile = await resolveHeroImageFile(prisma, {
      slideId: slide.id,
      slot: "desktop",
      variant: "webp",
      allowPrivate: true,
    });
    expect(privateFile.contentType).toBe("image/webp");
    expect(privateFile.absolutePath.includes(mediaRoot)).toBe(true);

    await deleteHomepageHeroSlide(prisma, {
      slideId: slide.id,
      actorUserId,
    });
    expect(await prisma.homepageHeroSlide.count()).toBe(0);
  });
});
