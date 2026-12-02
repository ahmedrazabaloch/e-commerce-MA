import { execFileSync } from "node:child_process";
import path from "node:path";
import pg from "pg";

/**
 * Shared helpers for isolated PostgreSQL test databases.
 * Never logs connection strings or credentials.
 */

export function databaseNameFromUrl(databaseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error("Database URL is not a valid URL.");
  }
  const name = parsed.pathname.replace(/^\//, "");
  if (!name) {
    throw new Error("Database URL is missing a database name path segment.");
  }
  return name;
}

export function assertDatabaseNameEndsWithTest(databaseUrl: string): void {
  const name = databaseNameFromUrl(databaseUrl);
  if (!name.endsWith("_test")) {
    throw new Error(
      "Isolated test database name must end with the `_test` suffix.",
    );
  }
}

export function assertUrlsNotEqual(
  left: string,
  right: string,
  message: string,
): void {
  if (left === right) {
    throw new Error(message);
  }
}

export async function ensureDatabaseExists(databaseUrl: string): Promise<void> {
  const databaseName = databaseNameFromUrl(databaseUrl);

  const maintenance = new URL(databaseUrl);
  maintenance.pathname = "/postgres";

  const client = new pg.Client({ connectionString: maintenance.toString() });
  await client.connect();
  try {
    const existing = await client.query<{ exists: boolean }>(
      `SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1) AS exists`,
      [databaseName],
    );
    if (!existing.rows[0]?.exists) {
      // Database names cannot be parameterized; validate strictly first.
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(databaseName)) {
        throw new Error(
          "Refusing to create test database with an unsafe name.",
        );
      }
      await client.query(`CREATE DATABASE "${databaseName}"`);
    }
  } finally {
    await client.end();
  }
}

export function applyMigrationsToDatabaseUrl(databaseUrl: string): void {
  const prismaCli = path.join(
    process.cwd(),
    "node_modules",
    "prisma",
    "build",
    "index.js",
  );

  try {
    execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
      },
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error: unknown) {
    let details = "unknown migrate deploy failure";
    if (error && typeof error === "object") {
      const stderr =
        "stderr" in error && typeof error.stderr === "string"
          ? error.stderr
          : "";
      const stdout =
        "stdout" in error && typeof error.stdout === "string"
          ? error.stdout
          : "";
      const message =
        "message" in error && typeof error.message === "string"
          ? error.message
          : "";
      details = (stderr || stdout || message).slice(0, 800) || details;
    }
    throw new Error(`Test database migrate deploy failed: ${details}`);
  }
}
