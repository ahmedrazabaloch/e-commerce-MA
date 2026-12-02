import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { parseEnv } from "@/lib/env";
import {
  applyMigrationsToDatabaseUrl,
  assertDatabaseNameEndsWithTest,
  assertUrlsNotEqual,
  ensureDatabaseExists,
} from "@/modules/identity/testing/postgres-test-database";

/**
 * Resolves an isolated PostgreSQL URL for RBAC seed tests.
 * Prefer SEED_TEST_DATABASE_URL; otherwise derive a sibling `*_seed_test`
 * database from DATABASE_URL. Never returns the development DATABASE_URL.
 * Does not log connection strings or credentials.
 */
export function resolveSeedTestDatabaseUrl(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string {
  const parsed = parseEnv(env);
  const explicit = parsed.SEED_TEST_DATABASE_URL?.trim();
  const development = parsed.DATABASE_URL?.trim();

  if (explicit) {
    if (development) {
      assertUrlsNotEqual(
        explicit,
        development,
        "SEED_TEST_DATABASE_URL must not equal DATABASE_URL (isolated test DB required).",
      );
    }
    const integration = parsed.INTEGRATION_TEST_DATABASE_URL?.trim();
    if (integration) {
      assertUrlsNotEqual(
        explicit,
        integration,
        "SEED_TEST_DATABASE_URL must not equal INTEGRATION_TEST_DATABASE_URL.",
      );
    }
    assertDatabaseNameEndsWithTest(explicit);
    return explicit;
  }

  if (!development) {
    throw new Error(
      "SEED_TEST_DATABASE_URL or DATABASE_URL is required to derive an isolated seed test database.",
    );
  }

  let url: URL;
  try {
    url = new URL(development);
  } catch {
    throw new Error(
      "DATABASE_URL is not a valid URL; cannot derive SEED_TEST database name.",
    );
  }

  const currentName = url.pathname.replace(/^\//, "");
  if (!currentName) {
    throw new Error("DATABASE_URL is missing a database name path segment.");
  }

  if (currentName.endsWith("_seed_test")) {
    throw new Error(
      "DATABASE_URL already points at a *_seed_test database; set SEED_TEST_DATABASE_URL explicitly to a different isolated database.",
    );
  }

  url.pathname = `/${currentName}_seed_test`;
  const derived = url.toString();
  if (derived === development) {
    throw new Error("Failed to derive an isolated seed test database URL.");
  }
  assertDatabaseNameEndsWithTest(derived);
  return derived;
}

export async function createSeedTestPrismaClient(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): Promise<{ prisma: PrismaClient; databaseUrl: string }> {
  const databaseUrl = resolveSeedTestDatabaseUrl(env);
  await ensureDatabaseExists(databaseUrl);
  applyMigrationsToDatabaseUrl(databaseUrl);

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  return { prisma, databaseUrl };
}
