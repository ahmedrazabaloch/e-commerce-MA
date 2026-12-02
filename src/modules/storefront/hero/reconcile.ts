import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@/generated/prisma/client";
import { resolveMediaRoot } from "@/modules/catalog/media/media-root";
import {
  pathExists,
  removeAbsoluteFileIfExists,
} from "@/modules/catalog/media/storage";
import { resolveHeroMediaAbsolutePath } from "@/modules/storefront/hero/paths";

export type HeroMediaReconcileFinding = {
  kind:
    | "missing_db_file"
    | "unreferenced_file"
    | "stale_staging_file"
    | "stale_temp_file"
    | "stale_backup_file";
  relativePath: string;
  absolutePath: string;
  detail: string;
  ageMs?: number;
};

export type HeroMediaReconcileReport = {
  mediaRoot: string;
  dryRun: boolean;
  findings: HeroMediaReconcileFinding[];
  deletedStagingFiles: string[];
};

function toRelativeUnderRoot(absolutePath: string, mediaRoot: string): string {
  const rel = path.relative(mediaRoot, absolutePath);
  return rel.split(path.sep).join("/");
}

function isStagingName(name: string): boolean {
  return name.includes(".incoming.");
}

function isTempName(name: string): boolean {
  return name.endsWith(".tmp") || /\.[a-f0-9]{16}\.tmp$/i.test(name);
}

function isBackupName(name: string): boolean {
  return name.includes(".bak.");
}

async function walkFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...(await walkFiles(absolute)));
    } else if (entry.isFile()) {
      out.push(absolute);
    }
  }
  return out;
}

/**
 * Dry-run hero media reconciliation under MEDIA_ROOT/hero.
 * Optionally deletes only aged staging/tmp/bak files.
 * Never deletes unreferenced originals/variants or DB rows.
 * Does not touch product media trees.
 */
export async function reconcileHeroMedia(
  prisma: PrismaClient,
  options: {
    mediaRoot?: string;
    dryRun?: boolean;
    applyStaleStaging?: boolean;
    minAgeMs?: number;
    now?: number;
  } = {},
): Promise<HeroMediaReconcileReport> {
  const mediaRoot = options.mediaRoot ?? resolveMediaRoot();
  const dryRun = options.dryRun !== false && !options.applyStaleStaging;
  const applyStaleStaging = options.applyStaleStaging === true;
  const minAgeMs = options.minAgeMs ?? 24 * 60 * 60 * 1000;
  const now = options.now ?? Date.now();

  const findings: HeroMediaReconcileFinding[] = [];
  const deletedStagingFiles: string[] = [];

  const rows = await prisma.homepageHeroSlide.findMany({
    select: {
      id: true,
      desktopOriginalPath: true,
      desktopWebpPath: true,
      desktopAvifPath: true,
      mobileOriginalPath: true,
      mobileWebpPath: true,
      mobileAvifPath: true,
    },
  });

  const referenced = new Set<string>();
  for (const row of rows) {
    for (const relative of [
      row.desktopOriginalPath,
      row.desktopWebpPath,
      row.desktopAvifPath,
      row.mobileOriginalPath,
      row.mobileWebpPath,
      row.mobileAvifPath,
    ]) {
      if (!relative) continue;
      referenced.add(relative);
      const absolute = resolveHeroMediaAbsolutePath(relative, mediaRoot);
      if (!(await pathExists(absolute))) {
        findings.push({
          kind: "missing_db_file",
          relativePath: relative,
          absolutePath: absolute,
          detail: `Missing file for hero slide ${row.id}`,
        });
      }
    }
  }

  const heroRoot = path.join(mediaRoot, "hero");
  const files = await walkFiles(heroRoot);
  for (const absolute of files) {
    const relative = toRelativeUnderRoot(absolute, mediaRoot);
    const base = path.basename(absolute);
    const info = await stat(absolute);
    const ageMs = now - info.mtimeMs;

    if (isTempName(base) || isStagingName(base) || isBackupName(base)) {
      const kind = isTempName(base)
        ? "stale_temp_file"
        : isBackupName(base)
          ? "stale_backup_file"
          : "stale_staging_file";
      findings.push({
        kind,
        relativePath: relative,
        absolutePath: absolute,
        detail: "Aged temporary hero media artifact",
        ageMs,
      });
      if (applyStaleStaging && !dryRun && ageMs >= minAgeMs) {
        await removeAbsoluteFileIfExists(absolute);
        deletedStagingFiles.push(relative);
      }
      continue;
    }

    if (!referenced.has(relative)) {
      findings.push({
        kind: "unreferenced_file",
        relativePath: relative,
        absolutePath: absolute,
        detail: "File under hero/ is not referenced by HomepageHeroSlide",
        ageMs,
      });
    }
  }

  return { mediaRoot, dryRun, findings, deletedStagingFiles };
}
