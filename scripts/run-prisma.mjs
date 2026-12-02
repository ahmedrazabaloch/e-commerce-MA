/**
 * Runs Prisma ORM 7 CLI with a non-secret placeholder DATABASE_URL when unset.
 * Placeholder exists only so `prisma generate` / `validate` can load config.
 * Never use this placeholder for migrate/deploy against a real database.
 */
import { spawnSync } from "node:child_process";

const PLACEHOLDER_DATABASE_URL =
  "postgresql://prisma:prisma@127.0.0.1:5432/mehmooda_aftab_dev?schema=public";

const args = process.argv.slice(2);

if (args.length === 0) {
  console.error("Usage: node scripts/run-prisma.mjs <prisma-args...>");
  process.exit(1);
}

const blockedWithoutRealUrl = new Set(["migrate", "db", "studio"]);

const primary = args[0] ?? "";
if (blockedWithoutRealUrl.has(primary) && !process.env.DATABASE_URL) {
  console.error(
    `Refusing to run "prisma ${args.join(" ")}" without a real DATABASE_URL.`,
  );
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = PLACEHOLDER_DATABASE_URL;
}

const result = spawnSync("pnpm", ["exec", "prisma", ...args], {
  stdio: "inherit",
  env: process.env,
  shell: true,
});

process.exit(result.status ?? 1);
