import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import type { PrismaClient } from "@/generated/prisma/client";
import { resolveMediaRoot } from "@/modules/catalog/media/media-root";
import { resolveSafeMediaAbsolutePath } from "@/modules/catalog/media/paths";
import {
  pathExists,
  removeAbsoluteFileIfExists,
} from "@/modules/catalog/media/storage";

export type MediaReconcileFinding = {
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

export type MediaReconcileReport = {
  mediaRoot: string;
  dryRun: boolean;
  findings: MediaReconcileFinding[];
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
 * Dry-run media reconciliation. Optionally deletes only aged staging/tmp/bak files.
 * Never deletes unreferenced originals/variants or DB rows.
 */
export async function reconcileProductMedia(
  prisma: PrismaClient,
  options: {
    mediaRoot?: string;
    dryRun?: boolean;
    applyStaleStaging?: boolean;
    minAgeMs?: number;
    now?: number;
  } = {},
): Promise<MediaReconcileReport> {
  const mediaRoot = options.mediaRoot ?? resolveMediaRoot();
  const dryRun = options.dryRun !== false && !options.applyStaleStaging;
  const applyStaleStaging = options.applyStaleStaging === true;
  const minAgeMs = options.minAgeMs ?? 24 * 60 * 60 * 1000;
  const now = options.now ?? Date.now();

  const findings: MediaReconcileFinding[] = [];
  const deletedStagingFiles: string[] = [];

  const rows = await prisma.productImage.findMany({
    select: {
      id: true,
      productId: true,
      originalPath: true,
      webpPath: true,
      avifPath: true,
    },
  });

  const referenced = new Set<string>();
  for (const row of rows) {
    for (const rel of [row.originalPath, row.webpPath, row.avifPath]) {
      if (!rel) continue;
      referenced.add(rel);
      const absolute = resolveSafeMediaAbsolutePath(rel, mediaRoot);
      if (!(await pathExists(absolute))) {
        findings.push({
          kind: "missing_db_file",
          relativePath: rel,
          absolutePath: absolute,
          detail: `ProductImage ${row.id} on product ${row.productId} references a missing file.`,
        });
      }
    }
  }

  const productsRoot = path.join(mediaRoot, "products");
  const files = await walkFiles(productsRoot);
  for (const absolute of files) {
    const relativePath = toRelativeUnderRoot(absolute, mediaRoot);
    const base = path.basename(absolute);
    const info = await stat(absolute);
    const ageMs = Math.max(0, now - info.mtimeMs);

    if (isStagingName(base)) {
      findings.push({
        kind: "stale_staging_file",
        relativePath,
        absolutePath: absolute,
        detail: "Abandoned .incoming staging file.",
        ageMs,
      });
      if (applyStaleStaging && ageMs >= minAgeMs) {
        if (!dryRun) {
          await removeAbsoluteFileIfExists(absolute);
          deletedStagingFiles.push(relativePath);
        }
      }
      continue;
    }

    if (isTempName(base)) {
      findings.push({
        kind: "stale_temp_file",
        relativePath,
        absolutePath: absolute,
        detail: "Abandoned temporary write file.",
        ageMs,
      });
      if (applyStaleStaging && ageMs >= minAgeMs) {
        if (!dryRun) {
          await removeAbsoluteFileIfExists(absolute);
          deletedStagingFiles.push(relativePath);
        }
      }
      continue;
    }

    if (isBackupName(base)) {
      findings.push({
        kind: "stale_backup_file",
        relativePath,
        absolutePath: absolute,
        detail: "Abandoned .bak replacement backup file.",
        ageMs,
      });
      if (applyStaleStaging && ageMs >= minAgeMs) {
        if (!dryRun) {
          await removeAbsoluteFileIfExists(absolute);
          deletedStagingFiles.push(relativePath);
        }
      }
      continue;
    }

    if (!referenced.has(relativePath)) {
      findings.push({
        kind: "unreferenced_file",
        relativePath,
        absolutePath: absolute,
        detail:
          "File is not referenced by any ProductImage row (includes leftover prior replacement versions). Reported only; originals/variants are never auto-deleted.",
        ageMs,
      });
    }
  }

  return {
    mediaRoot,
    dryRun: !applyStaleStaging || dryRun,
    findings,
    deletedStagingFiles,
  };
}
