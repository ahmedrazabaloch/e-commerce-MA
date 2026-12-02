import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { parseEnv } from "@/lib/env";

const globalForPrisma = globalThis as typeof globalThis & {
  prisma?: PrismaClient;
};

export class DatabaseConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DatabaseConfigurationError";
  }
}

export class DatabaseUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "DatabaseUnavailableError";
  }
}

/**
 * Returns a configured DATABASE_URL or undefined when unset.
 * Application startup and static routes must tolerate a missing URL.
 */
export function getDatabaseUrl(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string | undefined {
  return parseEnv(source).DATABASE_URL;
}

/**
 * Fail-closed Prisma accessor for database-backed operations only.
 * Uses the Prisma 7 PostgreSQL driver adapter. Do not call from static
 * routes that must work without PostgreSQL.
 */
export function getPrismaClient(): PrismaClient {
  const databaseUrl = getDatabaseUrl();

  if (!databaseUrl) {
    throw new DatabaseConfigurationError(
      "DATABASE_URL is required for database operations but is not configured.",
    );
  }

  if (!globalForPrisma.prisma) {
    const adapter = new PrismaPg({ connectionString: databaseUrl });
    globalForPrisma.prisma = new PrismaClient({ adapter });
  }

  return globalForPrisma.prisma;
}

/** Test helper to clear the singleton between cases. */
export function resetPrismaClientForTests(): void {
  void globalForPrisma.prisma?.$disconnect();
  globalForPrisma.prisma = undefined;
}
