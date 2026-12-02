import type { PrismaClient } from "@/generated/prisma/client";
import {
  requireStaffPermission,
  type SessionClaims,
} from "@/modules/identity/rbac/authorize";

/**
 * Authorizes homepage hero admin mutations/reads using live RBAC.
 * actorUserId is derived only from verified staff session claims.
 */
export async function authorizeHomepageAdmin(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<{ actorUserId: string; sessionControlId: string }> {
  const { userId, sessionControlId } = await requireStaffPermission(
    prisma,
    claims,
    "admin.homepage.manage",
  );
  return { actorUserId: userId, sessionControlId };
}
