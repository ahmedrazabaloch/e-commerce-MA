/**
 * Idempotent homepage reels demo import.
 *
 * Default is dry-run (no writes). Apply requires explicit --apply and an actor.
 *
 * Usage:
 *   pnpm homepage:reels:import-demo
 *   pnpm homepage:reels:import-demo -- --dry-run
 *   pnpm homepage:reels:import-demo -- --apply --actor-user-id <userId>
 *   pnpm homepage:reels:import-demo -- --apply --repair --actor-user-id <userId>
 *
 * Never logs filesystem paths or secrets.
 */
import "dotenv/config";
import { getPrismaClient } from "@/lib/db";
import {
  formatReelDemoImportReport,
  importHomepageReelDemoClips,
} from "@/modules/storefront/reels/demo-import";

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
  const apply = readFlag(args, "--apply");
  const repair = readFlag(args, "--repair");
  const dryRun = readFlag(args, "--dry-run") || !apply;
  const actorUserId = readOption(args, "--actor-user-id");

  if (repair && !apply) {
    throw new Error("--repair requires --apply.");
  }

  const prisma = getPrismaClient();
  try {
    const report = await importHomepageReelDemoClips(prisma, {
      mode: dryRun ? "dry-run" : "apply",
      repair,
      actorUserId,
    });
    console.log(formatReelDemoImportReport(report));
    if (report.failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const message =
    error instanceof Error
      ? error.message
      : "Homepage reels demo import failed.";
  console.error(
    message.replace(/[A-Za-z]:\\[^\s]+|\/(?:[\w.-]+\/)+[\w.-]+/g, "[path]"),
  );
  process.exitCode = 1;
});
