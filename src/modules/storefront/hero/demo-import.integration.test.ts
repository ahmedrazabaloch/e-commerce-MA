import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import { importHomepageHeroDemoSlides } from "@/modules/storefront/hero/demo-import";
import { HERO_SLIDES } from "@/modules/storefront/home/hero-slides";
import { resolveStorefrontHeroSlides } from "@/modules/storefront/hero/resolve-storefront-hero";
import { getPublishedHeroSlides } from "@/modules/storefront/hero/slide-service";

describe("homepage hero demo import (isolated integration)", () => {
  let prisma: PrismaClient;
  let mediaRoot: string;
  let previousMediaRoot: string | undefined;
  const actorUserId = "hero-demo-import-actor";
  const publicHeroDir = path.join(process.cwd(), "public", "hero");

  beforeAll(async () => {
    const created = await createIntegrationTestPrismaClient();
    prisma = created.prisma;
    await seedRolesAndPermissions(prisma);

    mediaRoot = await mkdtemp(path.join(os.tmpdir(), "ma-hero-demo-media-"));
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
        email: "hero-demo-import@example.com",
        emailVerified: new Date(),
      },
      update: {},
    });
  });

  it("dry-runs, imports once, stays idempotent, and respects managed-mode empty fallback", async () => {
    const dry = await importHomepageHeroDemoSlides(prisma, {
      mode: "dry-run",
      publicHeroDir,
    });
    expect(dry.created).toBe(3);
    expect(dry.failed).toBe(0);
    expect(await prisma.homepageHeroSlide.count()).toBe(0);

    const first = await importHomepageHeroDemoSlides(prisma, {
      mode: "apply",
      actorUserId,
      publicHeroDir,
    });
    expect(first.created).toBe(3);
    expect(first.skipped).toBe(0);
    expect(first.failed).toBe(0);
    expect(await prisma.homepageHeroSlide.count()).toBe(3);

    const published = await getPublishedHeroSlides(prisma);
    expect(published).toHaveLength(3);
    for (const catalog of HERO_SLIDES) {
      const match = await prisma.homepageHeroSlide.findUniqueOrThrow({
        where: { legacyKey: catalog.id },
      });
      expect(match.alt).toBe(catalog.alt);
      expect(match.desktopObjectPosition).toBe(catalog.desktopObjectPosition);
      expect(match.mobileObjectPosition).toBe(catalog.mobileObjectPosition);
      expect(match.status).toBe("PUBLISHED");
      expect(match.isEnabled).toBe(true);
    }

    const resolvedLive = await resolveStorefrontHeroSlides(prisma);
    expect(resolvedLive.source).toBe("database");
    expect(resolvedLive.slides).toHaveLength(3);
    expect(resolvedLive.awaitingImport).toBe(false);

    const second = await importHomepageHeroDemoSlides(prisma, {
      mode: "apply",
      actorUserId,
      publicHeroDir,
    });
    expect(second.created).toBe(0);
    expect(second.skipped).toBe(3);
    expect(second.failed).toBe(0);
    expect(await prisma.homepageHeroSlide.count()).toBe(3);

    await prisma.homepageHeroSlide.updateMany({
      data: { isEnabled: false, status: "DRAFT" },
    });

    const resolvedEmpty = await resolveStorefrontHeroSlides(prisma);
    expect(resolvedEmpty.source).toBe("database");
    expect(resolvedEmpty.slides).toEqual([]);
    expect(resolvedEmpty.awaitingImport).toBe(false);
  }, 300_000);
});
