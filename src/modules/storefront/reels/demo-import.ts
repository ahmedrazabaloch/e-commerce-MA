import { access, readFile } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  REEL_LEGACY_KEYS,
  type ReelLegacyKey,
} from "@/modules/storefront/reels/constants";
import { ReelDomainError } from "@/modules/storefront/reels/errors";
import {
  createHomepageReel,
  deleteHomepageReel,
} from "@/modules/storefront/reels/reel-service";
import { REEL_SLIDES } from "@/modules/storefront/home/reels";

export type ReelDemoImportMode = "dry-run" | "apply";

export type ReelDemoImportOptions = {
  mode: ReelDemoImportMode;
  /**
   * Required for apply mode. Must reference an existing User id used for audit.
   * Dry-run may omit this.
   */
  actorUserId?: string;
  /**
   * When true, existing legacyKey rows are deleted and re-created from public/reels.
   * Default false — existing reels are never overwritten.
   */
  repair?: boolean;
  /** Absolute or cwd-relative path to public/reels. Defaults to <cwd>/public/reels. */
  publicReelsDir?: string;
};

export type ReelDemoImportSlideResult = {
  legacyKey: ReelLegacyKey;
  status:
    | "created"
    | "skipped"
    | "repaired"
    | "would_create"
    | "would_repair"
    | "failed";
  reelId?: string;
  detail: string;
};

export type ReelDemoImportReport = {
  mode: ReelDemoImportMode;
  repair: boolean;
  created: number;
  skipped: number;
  repaired: number;
  failed: number;
  results: ReelDemoImportSlideResult[];
};

async function assertReadableFile(absolutePath: string): Promise<void> {
  try {
    await access(absolutePath);
  } catch {
    throw new ReelDomainError(
      "VALIDATION",
      `Required demo asset is missing: ${path.basename(absolutePath)}`,
    );
  }
}

/**
 * Idempotent demo reel import from public/reels reel-01..07.
 *
 * - Default apply: create missing reels only; never overwrite existing.
 * - dry-run: no DB/media writes.
 * - repair: explicit overwrite of existing legacyKey reels (opt-in).
 * - Never returns filesystem paths in the report.
 */
export async function importHomepageReelDemoClips(
  prisma: PrismaClient,
  options: ReelDemoImportOptions,
): Promise<ReelDemoImportReport> {
  const repair = options.repair === true;
  const mode = options.mode;
  const actorUserId = options.actorUserId?.trim() || "";
  const publicReelsDir =
    options.publicReelsDir?.trim() ||
    path.join(process.cwd(), "public", "reels");

  if (mode === "apply" && !actorUserId) {
    throw new ReelDomainError(
      "ACTOR_REQUIRED",
      "actorUserId is required for apply mode (audit actor).",
    );
  }

  const report: ReelDemoImportReport = {
    mode,
    repair,
    created: 0,
    skipped: 0,
    repaired: 0,
    failed: 0,
    results: [],
  };

  for (const legacyKey of REEL_LEGACY_KEYS) {
    const catalog = REEL_SLIDES.find((slide) => slide.id === legacyKey);
    if (!catalog) {
      report.failed += 1;
      report.results.push({
        legacyKey,
        status: "failed",
        detail: "Missing static catalog entry.",
      });
      continue;
    }

    const fileName = `${legacyKey}.mp4`;
    const absolutePath = path.join(publicReelsDir, fileName);

    try {
      await assertReadableFile(absolutePath);
      const existing = await prisma.homepageReel.findUnique({
        where: { legacyKey },
      });

      if (existing && !repair) {
        report.skipped += 1;
        report.results.push({
          legacyKey,
          status: "skipped",
          reelId: existing.id,
          detail: "Already imported.",
        });
        continue;
      }

      if (mode === "dry-run") {
        if (existing && repair) {
          report.repaired += 1;
          report.results.push({
            legacyKey,
            status: "would_repair",
            reelId: existing.id,
            detail: "Would replace existing clip from public/reels.",
          });
        } else {
          report.created += 1;
          report.results.push({
            legacyKey,
            status: "would_create",
            detail: "Would create clip from public/reels.",
          });
        }
        continue;
      }

      if (existing && repair) {
        await deleteHomepageReel(prisma, {
          actorUserId,
          reelId: existing.id,
        });
      }

      const bytes = await readFile(absolutePath);
      const created = await createHomepageReel(prisma, {
        actorUserId,
        label: catalog.label,
        bytes,
        legacyKey,
      });

      if (existing && repair) {
        report.repaired += 1;
        report.results.push({
          legacyKey,
          status: "repaired",
          reelId: created.id,
          detail: "Replaced existing clip from public/reels.",
        });
      } else {
        report.created += 1;
        report.results.push({
          legacyKey,
          status: "created",
          reelId: created.id,
          detail: "Imported from public/reels.",
        });
      }
    } catch (error: unknown) {
      report.failed += 1;
      report.results.push({
        legacyKey,
        status: "failed",
        detail:
          error instanceof Error ? error.message : "Unknown import failure.",
      });
    }
  }

  return report;
}

export function formatReelDemoImportReport(
  report: ReelDemoImportReport,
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
        reelId: row.reelId ?? null,
        detail: row.detail,
      })),
    },
    null,
    2,
  );
}
