import "dotenv/config";
import { defineConfig, env } from "prisma/config";

/**
 * Prisma ORM 7 CLI configuration.
 * DATABASE_URL is required for migrate/seed and other live DB CLI operations.
 * Application static routes do not require DATABASE_URL at runtime.
 */
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed-roles.ts",
  },
  datasource: {
    url: env("DATABASE_URL"),
  },
});
