/**
 * Private operator Super Admin bootstrap entrypoint.
 * Does not run automatically. Requires BOOTSTRAP_SECRET and a verified user email.
 *
 * Env loading: invoked directly via `tsx`, so it does NOT go through
 * prisma.config.ts. Load `.env` here with dotenv's default non-override
 * behavior so existing process-level variables still win.
 *
 * Usage (after additive migration + role seed approvals):
 *   pnpm bootstrap:super-admin -- --email verified@example.com
 *   pnpm exec tsx scripts/bootstrap-super-admin.ts --email verified@example.com
 */
import "dotenv/config";
import { getPrismaClient } from "../src/lib/db";
import {
  parseBootstrapEmailArg,
  resolveBootstrapSecret,
} from "../src/modules/identity/bootstrap/cli";
import { bootstrapSuperAdmin } from "../src/modules/identity/bootstrap/super-admin";

async function main(): Promise<void> {
  const email = parseBootstrapEmailArg(process.argv.slice(2));
  const secret = resolveBootstrapSecret(process.env);

  const prisma = getPrismaClient();
  try {
    const result = await bootstrapSuperAdmin(prisma, {
      targetEmail: email,
      bootstrapSecret: secret,
      actorNote: "cli_bootstrap",
    });
    console.log("Bootstrap completed for userId:", result.userId);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
