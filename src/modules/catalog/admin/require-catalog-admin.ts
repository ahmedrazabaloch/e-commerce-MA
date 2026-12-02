import type { PrismaClient } from "@/generated/prisma/client";
import { authorizeCatalogAdmin } from "@/modules/catalog/admin/authorize-catalog-admin";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";

export {
  authorizeCatalogAdmin,
  omitClientActorFields,
} from "@/modules/catalog/admin/authorize-catalog-admin";

/**
 * Server-entry helper: load Auth.js session, then enforce catalog permission.
 * Fail closed when unauthenticated.
 */
export async function requireCatalogAdminFromSession(
  prisma: PrismaClient,
): Promise<{ actorUserId: string; sessionControlId: string }> {
  const session = await auth();
  const claims = sessionClaimsFromAuthSession(session);
  if (!claims.sub) {
    throw new AuthorizationError("Authentication required.");
  }
  return authorizeCatalogAdmin(prisma, claims);
}
