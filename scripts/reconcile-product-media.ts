/**
 * Dry-run (default) product media reconciliation.
 *
 * Usage:
 *   pnpm media:reconcile
 *   pnpm media:reconcile -- --apply-stale-staging --min-age-hours=24
 *
 * Never deletes unreferenced originals/variants or database rows.
 */
import { getPrismaClient } from "@/lib/db";
import { reconcileProductMedia } from "@/modules/catalog/media/reconcile";

function readFlag(args: string[], name: string): boolean {
  return args.includes(name);
}

function readOption(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  return args[index + 1];
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const applyStaleStaging = readFlag(args, "--apply-stale-staging");
  const minAgeHoursRaw = readOption(args, "--min-age-hours");
  const minAgeHours = minAgeHoursRaw ? Number(minAgeHoursRaw) : 24;
  if (!Number.isFinite(minAgeHours) || minAgeHours < 0) {
    throw new Error("--min-age-hours must be a non-negative number.");
  }

  const prisma = getPrismaClient();
  try {
    const report = await reconcileProductMedia(prisma, {
      applyStaleStaging,
      minAgeMs: minAgeHours * 60 * 60 * 1000,
      dryRun: !applyStaleStaging,
    });

    console.log(
      JSON.stringify(
        {
          mediaRoot: report.mediaRoot,
          dryRun: report.dryRun,
          findingCount: report.findings.length,
          deletedStagingFiles: report.deletedStagingFiles,
          findings: report.findings.map((row) => ({
            kind: row.kind,
            relativePath: row.relativePath,
            detail: row.detail,
            ageMs: row.ageMs,
          })),
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Media reconcile failed.",
  );
  process.exitCode = 1;
});
