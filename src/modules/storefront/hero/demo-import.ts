import { access, readFile } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  HERO_LEGACY_KEYS,
  type HeroLegacyKey,
} from "@/modules/storefront/hero/constants";
import { HeroDomainError } from "@/modules/storefront/hero/errors";
import {
  createHomepageHeroSlide,
  deleteHomepageHeroSlide,
  publishHomepageHeroSlide,
  updateHomepageHeroSlideMeta,
  uploadOrReplaceHeroSlot,
} from "@/modules/storefront/hero/slide-service";
import { HERO_SLIDES } from "@/modules/storefront/home/hero-slides";

export type HeroDemoImportMode = "dry-run" | "apply";

export type HeroDemoImportOptions = {
  mode: HeroDemoImportMode;
  /**
   * Required for apply mode. Must reference an existing User id used for audit.
   * Dry-run may omit this.
   */
  actorUserId?: string;
  /**
   * When true, existing legacyKey rows are re-uploaded/meta-updated/published.
   * Default false — existing slides are never overwritten.
   */
  repair?: boolean;
  /** Absolute or cwd-relative path to public/hero. Defaults to <cwd>/public/hero. */
  publicHeroDir?: string;
};

export type HeroDemoImportSlideResult = {
  legacyKey: HeroLegacyKey;
  status:
    | "created"
    | "skipped"
    | "repaired"
    | "would_create"
    | "would_repair"
    | "failed";
  slideId?: string;
  detail: string;
};

export type HeroDemoImportReport = {
  mode: HeroDemoImportMode;
  repair: boolean;
  created: number;
  skipped: number;
  repaired: number;
  failed: number;
  results: HeroDemoImportSlideResult[];
};

type DemoSpec = {
  legacyKey: HeroLegacyKey;
  alt: string;
  desktopObjectPosition: string;
  mobileObjectPosition: string;
  desktopFileName: string;
  mobileFileName: string;
};

function buildDemoSpecs(): DemoSpec[] {
  return HERO_LEGACY_KEYS.map((legacyKey) => {
    const catalog = HERO_SLIDES.find((slide) => slide.id === legacyKey);
    if (!catalog) {
      throw new Error(`Missing static catalog entry for ${legacyKey}.`);
    }
    return {
      legacyKey,
      alt: catalog.alt,
      desktopObjectPosition: catalog.desktopObjectPosition,
      mobileObjectPosition: catalog.mobileObjectPosition,
      desktopFileName: `${legacyKey}-desktop.webp`,
      mobileFileName: `${legacyKey}-mobile.webp`,
    };
  });
}

async function assertReadableFile(absolutePath: string): Promise<void> {
  try {
    await access(absolutePath);
  } catch {
    throw new HeroDomainError(
      "VALIDATION",
      `Required demo asset is missing: ${path.basename(absolutePath)}`,
    );
  }
}

/**
 * Idempotent demo hero import from public/hero slide-01..03 pairs.
 *
 * - Default apply: create missing slides only; never overwrite existing.
 * - dry-run: no DB/media writes.
 * - repair: explicit overwrite of existing legacyKey slides (opt-in).
 * - Never returns filesystem paths in the report.
 */
export async function importHomepageHeroDemoSlides(
  prisma: PrismaClient,
  options: HeroDemoImportOptions,
): Promise<HeroDemoImportReport> {
  const repair = options.repair === true;
  const mode = options.mode;
  const actorUserId = options.actorUserId?.trim() || "";
  const publicHeroDir =
    options.publicHeroDir?.trim() || path.join(process.cwd(), "public", "hero");

  if (mode === "apply" && !actorUserId) {
    throw new HeroDomainError(
      "ACTOR_REQUIRED",
      "actorUserId is required for apply mode (audit actor).",
    );
  }

  if (mode === "apply") {
    const actor = await prisma.user.findUnique({
      where: { id: actorUserId },
      select: { id: true },
    });
    if (!actor) {
      throw new HeroDomainError(
        "VALIDATION",
        "actorUserId does not match an existing user.",
      );
    }
  }

  const specs = buildDemoSpecs();
  const results: HeroDemoImportSlideResult[] = [];
  let created = 0;
  let skipped = 0;
  let repaired = 0;
  let failed = 0;

  for (const spec of specs) {
    try {
      const desktopAbs = path.join(publicHeroDir, spec.desktopFileName);
      const mobileAbs = path.join(publicHeroDir, spec.mobileFileName);
      await assertReadableFile(desktopAbs);
      await assertReadableFile(mobileAbs);

      const existing = await prisma.homepageHeroSlide.findUnique({
        where: { legacyKey: spec.legacyKey },
      });

      if (existing && !repair) {
        skipped += 1;
        results.push({
          legacyKey: spec.legacyKey,
          status: "skipped",
          slideId: existing.id,
          detail:
            "legacyKey already present; default import does not overwrite",
        });
        continue;
      }

      if (mode === "dry-run") {
        if (existing) {
          if (repair) {
            repaired += 1;
            results.push({
              legacyKey: spec.legacyKey,
              status: "would_repair",
              slideId: existing.id,
              detail: "would repair existing slide (repair flag set)",
            });
          } else {
            skipped += 1;
            results.push({
              legacyKey: spec.legacyKey,
              status: "skipped",
              slideId: existing.id,
              detail: "would skip existing slide",
            });
          }
        } else {
          created += 1;
          results.push({
            legacyKey: spec.legacyKey,
            status: "would_create",
            detail: "would create published slide from public/hero pair",
          });
        }
        continue;
      }

      // apply mode
      if (existing && repair) {
        await updateHomepageHeroSlideMeta(prisma, {
          slideId: existing.id,
          actorUserId,
          alt: spec.alt,
          desktopObjectPosition: spec.desktopObjectPosition,
          mobileObjectPosition: spec.mobileObjectPosition,
          isEnabled: true,
        });
        const desktopBytes = await readFile(desktopAbs);
        const mobileBytes = await readFile(mobileAbs);
        await uploadOrReplaceHeroSlot(prisma, {
          slideId: existing.id,
          slot: "desktop",
          actorUserId,
          bytes: desktopBytes,
        });
        await uploadOrReplaceHeroSlot(prisma, {
          slideId: existing.id,
          slot: "mobile",
          actorUserId,
          bytes: mobileBytes,
        });
        await publishHomepageHeroSlide(prisma, {
          slideId: existing.id,
          actorUserId,
        });
        repaired += 1;
        results.push({
          legacyKey: spec.legacyKey,
          status: "repaired",
          slideId: existing.id,
          detail: "existing slide meta/images refreshed and published",
        });
        continue;
      }

      // Create path — publish only after both slots succeed; delete draft on failure.
      let slideId: string | null = null;
      try {
        const createdSlide = await createHomepageHeroSlide(prisma, {
          actorUserId,
          legacyKey: spec.legacyKey,
          alt: spec.alt,
          desktopObjectPosition: spec.desktopObjectPosition,
          mobileObjectPosition: spec.mobileObjectPosition,
        });
        slideId = createdSlide.id;

        const desktopBytes = await readFile(desktopAbs);
        const mobileBytes = await readFile(mobileAbs);
        await uploadOrReplaceHeroSlot(prisma, {
          slideId,
          slot: "desktop",
          actorUserId,
          bytes: desktopBytes,
        });
        await uploadOrReplaceHeroSlot(prisma, {
          slideId,
          slot: "mobile",
          actorUserId,
          bytes: mobileBytes,
        });
        await publishHomepageHeroSlide(prisma, {
          slideId,
          actorUserId,
        });

        created += 1;
        results.push({
          legacyKey: spec.legacyKey,
          status: "created",
          slideId,
          detail: "created published slide from public/hero pair",
        });
      } catch (error: unknown) {
        if (slideId) {
          await deleteHomepageHeroSlide(prisma, {
            slideId,
            actorUserId,
          }).catch(() => undefined);
        }
        throw error;
      }
    } catch (error: unknown) {
      failed += 1;
      const detail =
        error instanceof Error ? error.message : "Unknown demo import failure.";
      results.push({
        legacyKey: spec.legacyKey,
        status: "failed",
        detail: detail.replace(
          /[A-Za-z]:\\[^\s]+|\/(?:[\w.-]+\/)+[\w.-]+/g,
          "[path]",
        ),
      });
    }
  }

  return {
    mode,
    repair,
    created,
    skipped,
    repaired,
    failed,
    results,
  };
}

export function formatHeroDemoImportReport(
  report: HeroDemoImportReport,
): string {
  return JSON.stringify(
    {
      mode: report.mode,
      repair: report.repair,
      created: report.created,
      skipped: report.skipped,
      repaired: report.repaired,
      failed: report.failed,
      results: report.results.map((row) => ({
        legacyKey: row.legacyKey,
        status: row.status,
        slideId: row.slideId ?? null,
        detail: row.detail,
      })),
    },
    null,
    2,
  );
}
