/**
 * Idempotent homepage hero demo import (Phase 3.1C tooling).
 *
 * Default is dry-run (no writes). Apply requires explicit --apply and an actor.
 *
 * Env loading: invoked directly via `tsx`, so it does NOT go through
 * prisma.config.ts. Load `.env` here with dotenv's default non-override
 * behavior so existing process-level variables still win.
 *
 * Usage:
 *   pnpm homepage:hero:import-demo
 *   pnpm homepage:hero:import-demo -- --dry-run
 *   pnpm homepage:hero:import-demo -- --apply --actor-user-id <userId>
 *   pnpm homepage:hero:import-demo -- --apply --repair --actor-user-id <userId>
 *
 * Never logs filesystem paths or secrets.
 * Do not run --apply against operator DBs without separate activation approval.
 */
import "dotenv/config";
import { getPrismaClient } from "@/lib/db";
import {
  formatHeroDemoImportReport,
  importHomepageHeroDemoSlides,
} from "@/modules/storefront/hero/demo-import";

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
    const report = await importHomepageHeroDemoSlides(prisma, {
      mode: dryRun ? "dry-run" : "apply",
      repair,
      actorUserId,
    });
    console.log(formatHeroDemoImportReport(report));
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
      : "Homepage hero demo import failed.";
  console.error(
    message.replace(/[A-Za-z]:\\[^\s]+|\/(?:[\w.-]+\/)+[\w.-]+/g, "[path]"),
  );
  process.exitCode = 1;
});
