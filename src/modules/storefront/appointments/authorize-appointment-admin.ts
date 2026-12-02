import type { PrismaClient } from "@/generated/prisma/client";
import {
  requireStaffPermission,
  type SessionClaims,
} from "@/modules/identity/rbac/authorize";

/**
 * Authorizes appointment admin reads/mutations using live RBAC.
 * actorUserId is derived only from verified staff session claims.
 */
export async function authorizeAppointmentAdmin(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<{ actorUserId: string; sessionControlId: string }> {
  const { userId, sessionControlId } = await requireStaffPermission(
    prisma,
    claims,
    "admin.appointments.manage",
  );
  return { actorUserId: userId, sessionControlId };
}
