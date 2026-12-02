import type { PrismaClient } from "@/generated/prisma/client";
import {
  requireStaffPermission,
  type SessionClaims,
} from "@/modules/identity/rbac/authorize";

/**
 * Authorizes catalog admin mutations/reads using live RBAC.
 * actorUserId is derived only from verified staff session claims.
 */
export async function authorizeCatalogAdmin(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<{ actorUserId: string; sessionControlId: string }> {
  const { userId, sessionControlId } = await requireStaffPermission(
    prisma,
    claims,
    "admin.catalog.manage",
  );
  return { actorUserId: userId, sessionControlId };
}

/**
 * Strips any client-supplied actor/role forgery fields before domain calls.
 */
export function omitClientActorFields<T extends Record<string, unknown>>(
  input: T,
): Omit<T, "actorUserId" | "role" | "roles" | "permissions" | "userId"> {
  const rest: Record<string, unknown> = { ...input };
  delete rest.actorUserId;
  delete rest.role;
  delete rest.roles;
  delete rest.permissions;
  delete rest.userId;
  return rest as Omit<
    T,
    "actorUserId" | "role" | "roles" | "permissions" | "userId"
  >;
}
