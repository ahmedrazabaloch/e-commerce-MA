/**
 * Idempotent catalog taxonomy seed (categories + fabric codes).
 * Does NOT create products, demo inventory, users, or RBAC assignments.
 * Separate from prisma/seed-roles.ts — never mixed into `prisma db seed`.
 *
 * Run explicitly after migrations when desired:
 *   pnpm db:seed-catalog-taxonomy
 *
 * Do not point this script at production without operator approval.
 *
 * Env loading: this entrypoint is invoked directly via `tsx` and therefore
 * does NOT go through prisma.config.ts. Load `.env` here with dotenv's default
 * non-override behavior so existing process-level variables still win.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { parseEnv } from "../src/lib/env";
import { seedCatalogTaxonomy } from "../src/modules/catalog/seed/taxonomy-catalog";

const databaseUrl = parseEnv(process.env).DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to seed catalog taxonomy.");
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const result = await seedCatalogTaxonomy(prisma);
  console.log(
    `Seeded catalog taxonomy: ${result.categoryCount} categories [${result.categorySlugs.join(", ")}], ${result.fabricCodeCount} fabric codes.`,
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
