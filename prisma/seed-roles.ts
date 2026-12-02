/**
 * Idempotent role / permission taxonomy seed.
 * Does NOT create users, passwords, or Super Admin accounts.
 * Does NOT assign SUPER_ADMIN to any user.
 *
 * RBAC policy:
 * - SUPER_ADMIN → exactly PERMISSION_CATALOG keys (reconciled each run)
 * - STAFF → no permissions by default (manual grants preserved)
 * - CUSTOMER → no admin permissions by default (manual grants preserved)
 *
 * Run explicitly after migrations when desired:
 *   pnpm db:seed-roles
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { seedRolesAndPermissions } from "../src/modules/identity/rbac/seed-roles-and-permissions";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to seed roles.");
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

async function main(): Promise<void> {
  const result = await seedRolesAndPermissions(prisma);
  console.log(
    `Seeded roles [${result.roleNames.join(", ")}] with SUPER_ADMIN permissions [${result.superAdminPermissionKeys.join(", ")}]`,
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
