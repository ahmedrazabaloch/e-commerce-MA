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
 * Resolves the dedicated PostgreSQL URL for identity integration tests.
 *
 * Fail-closed rules:
 * - INTEGRATION_TEST_DATABASE_URL is required (no DATABASE_URL fallback).
 * - Must not equal development DATABASE_URL.
 * - Must not equal SEED_TEST_DATABASE_URL when that is set.
 * - Database name must end with `_test`.
 *
 * Never logs connection strings or credentials.
 */
export function resolveIntegrationTestDatabaseUrl(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string {
  const parsed = parseEnv(env);
  const explicit = parsed.INTEGRATION_TEST_DATABASE_URL?.trim();

  if (!explicit) {
    throw new Error(
      "INTEGRATION_TEST_DATABASE_URL is required for PostgreSQL integration tests (no DATABASE_URL fallback).",
    );
  }

  const development = parsed.DATABASE_URL?.trim();
  if (development) {
    assertUrlsNotEqual(
      explicit,
      development,
      "INTEGRATION_TEST_DATABASE_URL must not equal DATABASE_URL (isolated test DB required).",
    );
  }

  const seedTest = parsed.SEED_TEST_DATABASE_URL?.trim();
  if (seedTest) {
    assertUrlsNotEqual(
      explicit,
      seedTest,
      "INTEGRATION_TEST_DATABASE_URL must not equal SEED_TEST_DATABASE_URL.",
    );
  }

  assertDatabaseNameEndsWithTest(explicit);
  return explicit;
}

/**
 * Creates a Prisma client against the validated integration test database,
 * creating the database and applying migrations when needed.
 * Migrate deploy targets only the validated integration URL.
 */
export async function createIntegrationTestPrismaClient(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): Promise<{ prisma: PrismaClient; databaseUrl: string }> {
  const databaseUrl = resolveIntegrationTestDatabaseUrl(env);
  await ensureDatabaseExists(databaseUrl);
  applyMigrationsToDatabaseUrl(databaseUrl);

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });
  return { prisma, databaseUrl };
}

/**
 * Removes durable identity fixtures created by integration suites while
 * preserving Role / Permission / RolePermission catalog rows.
 */
export async function resetIdentityIntegrationFixtures(
  prisma: PrismaClient,
): Promise<void> {
  await prisma.auditEvent.deleteMany();
  await prisma.bootstrapState.deleteMany();
  await prisma.authSessionControl.deleteMany();
  await prisma.mfaChallenge.deleteMany();
  await prisma.staffMfaBackupCode.deleteMany();
  await prisma.staffMfa.deleteMany();
  await prisma.staffProfile.deleteMany();
  await prisma.userRole.deleteMany();
  await prisma.account.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();
  await prisma.verificationToken.deleteMany();
  await prisma.authVerificationDeliveryFailure.deleteMany();
  await prisma.authRateLimit.deleteMany();
}
