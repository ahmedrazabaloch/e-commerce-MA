import fs from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { HERO_LEGACY_KEYS } from "@/modules/storefront/hero/constants";
import {
  formatHeroDemoImportReport,
  importHomepageHeroDemoSlides,
} from "@/modules/storefront/hero/demo-import";
import { HeroDomainError } from "@/modules/storefront/hero/errors";

describe("homepage hero demo import CLI entrypoint", () => {
  it("loads dotenv/config before database access (tsx bypasses prisma.config.ts)", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "scripts/import-homepage-hero-demo.ts"),
      "utf8",
    );
    const dotenvImport = source.indexOf('import "dotenv/config"');
    const prismaClient = source.indexOf("getPrismaClient");
    expect(dotenvImport).toBeGreaterThanOrEqual(0);
    expect(prismaClient).toBeGreaterThan(dotenvImport);
    expect(source).not.toContain("AUTH_SECRET");
    expect(source).not.toMatch(/DATABASE_URL\s*=/);
    expect(source).not.toContain("fallback");
  });
});

const createHomepageHeroSlide = vi.fn();
const deleteHomepageHeroSlide = vi.fn();
const publishHomepageHeroSlide = vi.fn();
const updateHomepageHeroSlideMeta = vi.fn();
const uploadOrReplaceHeroSlot = vi.fn();

vi.mock("@/modules/storefront/hero/slide-service", () => ({
  createHomepageHeroSlide: (...args: unknown[]) =>
    createHomepageHeroSlide(...args),
  deleteHomepageHeroSlide: (...args: unknown[]) =>
    deleteHomepageHeroSlide(...args),
  publishHomepageHeroSlide: (...args: unknown[]) =>
    publishHomepageHeroSlide(...args),
  updateHomepageHeroSlideMeta: (...args: unknown[]) =>
    updateHomepageHeroSlideMeta(...args),
  uploadOrReplaceHeroSlot: (...args: unknown[]) =>
    uploadOrReplaceHeroSlot(...args),
}));

async function writeDemoPair(dir: string, legacyKey: string): Promise<void> {
  const bytes = await sharp({
    create: {
      width: 64,
      height: 48,
      channels: 3,
      background: { r: 20, g: 40, b: 60 },
    },
  })
    .webp()
    .toBuffer();
  await writeFile(path.join(dir, `${legacyKey}-desktop.webp`), bytes);
  await writeFile(path.join(dir, `${legacyKey}-mobile.webp`), bytes);
}

describe("importHomepageHeroDemoSlides", () => {
  let publicHeroDir: string;
  const actorUserId = "actor-user-1";

  beforeEach(async () => {
    publicHeroDir = await mkdtemp(path.join(os.tmpdir(), "ma-hero-demo-"));
    for (const key of HERO_LEGACY_KEYS) {
      await writeDemoPair(publicHeroDir, key);
    }
    createHomepageHeroSlide.mockReset();
    deleteHomepageHeroSlide.mockReset();
    publishHomepageHeroSlide.mockReset();
    updateHomepageHeroSlideMeta.mockReset();
    uploadOrReplaceHeroSlot.mockReset();
  });

  afterEach(async () => {
    await rm(publicHeroDir, { recursive: true, force: true }).catch(
      () => undefined,
    );
  });

  it("dry-run reports would_create without calling write services", async () => {
    const prisma = {
      user: { findUnique: vi.fn() },
      homepageHeroSlide: {
        findUnique: vi.fn(async () => null),
      },
    };

    const report = await importHomepageHeroDemoSlides(prisma as never, {
      mode: "dry-run",
      publicHeroDir,
    });

    expect(report.mode).toBe("dry-run");
    expect(report.created).toBe(3);
    expect(report.skipped).toBe(0);
    expect(report.failed).toBe(0);
    expect(report.results.every((row) => row.status === "would_create")).toBe(
      true,
    );
    expect(createHomepageHeroSlide).not.toHaveBeenCalled();
    expect(uploadOrReplaceHeroSlot).not.toHaveBeenCalled();
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("skips existing legacyKey slides by default (idempotent / no overwrite)", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn(async () => ({ id: actorUserId })),
      },
      homepageHeroSlide: {
        findUnique: vi.fn(
          async ({ where }: { where: { legacyKey: string } }) => ({
            id: `existing-${where.legacyKey}`,
            legacyKey: where.legacyKey,
          }),
        ),
      },
    };

    const report = await importHomepageHeroDemoSlides(prisma as never, {
      mode: "apply",
      actorUserId,
      publicHeroDir,
    });

    expect(report.skipped).toBe(3);
    expect(report.created).toBe(0);
    expect(report.results.every((row) => row.status === "skipped")).toBe(true);
    expect(createHomepageHeroSlide).not.toHaveBeenCalled();
    expect(uploadOrReplaceHeroSlot).not.toHaveBeenCalled();
  });

  it("creates published slides through the hero media pipeline", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn(async () => ({ id: actorUserId })),
      },
      homepageHeroSlide: {
        findUnique: vi.fn(async () => null),
      },
    };

    createHomepageHeroSlide.mockImplementation(
      async (_prisma: unknown, input: { legacyKey: string }) => ({
        id: `created-${input.legacyKey}`,
      }),
    );
    uploadOrReplaceHeroSlot.mockResolvedValue({});
    publishHomepageHeroSlide.mockResolvedValue({});

    const report = await importHomepageHeroDemoSlides(prisma as never, {
      mode: "apply",
      actorUserId,
      publicHeroDir,
    });

    expect(report.created).toBe(3);
    expect(report.failed).toBe(0);
    expect(createHomepageHeroSlide).toHaveBeenCalledTimes(3);
    expect(uploadOrReplaceHeroSlot).toHaveBeenCalledTimes(6);
    expect(publishHomepageHeroSlide).toHaveBeenCalledTimes(3);
    expect(
      createHomepageHeroSlide.mock.calls.map(
        (call: unknown[]) => (call[1] as { legacyKey: string }).legacyKey,
      ),
    ).toEqual([...HERO_LEGACY_KEYS]);
  });

  it("deletes incomplete drafts on partial failure and continues remaining slides", async () => {
    const prisma = {
      user: {
        findUnique: vi.fn(async () => ({ id: actorUserId })),
      },
      homepageHeroSlide: {
        findUnique: vi.fn(async () => null),
      },
    };

    createHomepageHeroSlide.mockImplementation(
      async (_prisma: unknown, input: { legacyKey: string }) => ({
        id: `created-${input.legacyKey}`,
      }),
    );
    uploadOrReplaceHeroSlot.mockImplementation(
      async (_prisma: unknown, input: { slideId: string; slot: string }) => {
        if (input.slideId === "created-slide-02" && input.slot === "mobile") {
          throw new HeroDomainError("VALIDATION", "Simulated slot failure");
        }
        return {};
      },
    );
    publishHomepageHeroSlide.mockResolvedValue({});
    deleteHomepageHeroSlide.mockResolvedValue(undefined);

    const report = await importHomepageHeroDemoSlides(prisma as never, {
      mode: "apply",
      actorUserId,
      publicHeroDir,
    });

    expect(report.created).toBe(2);
    expect(report.failed).toBe(1);
    expect(
      report.results.find((row) => row.legacyKey === "slide-02")?.status,
    ).toBe("failed");
    expect(deleteHomepageHeroSlide).toHaveBeenCalledWith(prisma, {
      slideId: "created-slide-02",
      actorUserId,
    });
    expect(
      publishHomepageHeroSlide.mock.calls.map(
        (call: unknown[]) => (call[1] as { slideId: string }).slideId,
      ),
    ).toEqual(["created-slide-01", "created-slide-03"]);
  });

  it("requires actorUserId for apply and never leaks filesystem paths in reports", async () => {
    await expect(
      importHomepageHeroDemoSlides(
        {
          user: { findUnique: vi.fn() },
          homepageHeroSlide: { findUnique: vi.fn() },
        } as never,
        { mode: "apply", publicHeroDir },
      ),
    ).rejects.toMatchObject({ code: "ACTOR_REQUIRED" });

    const prisma = {
      user: {
        findUnique: vi.fn(async () => ({ id: actorUserId })),
      },
      homepageHeroSlide: {
        findUnique: vi.fn(async () => null),
      },
    };
    createHomepageHeroSlide.mockRejectedValue(
      new Error(`Write failed at ${publicHeroDir}\\slide-01-desktop.webp`),
    );

    const report = await importHomepageHeroDemoSlides(prisma as never, {
      mode: "apply",
      actorUserId,
      publicHeroDir,
    });

    const printed = formatHeroDemoImportReport(report);
    expect(printed).not.toContain(publicHeroDir);
    expect(printed).not.toMatch(/[A-Za-z]:\\/);
    expect(report.failed).toBe(3);
  });
});
