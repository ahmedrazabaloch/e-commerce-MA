import { SessionKind, type PrismaClient } from "@/generated/prisma/client";
import { MFA_PENDING_TYP, ROLE_CUSTOMER } from "@/modules/identity/constants";
import { createMfaChallenge } from "@/modules/identity/mfa/staff-mfa";
import {
  isStaffRole,
  loadUserRoleNames,
} from "@/modules/identity/rbac/authorize";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";

/**
 * Establishes JWT claim seeds after OAuth / Magic Link / credentials identity.
 * Staff always enter MFA-pending. Unaffiliated users receive CUSTOMER only —
 * never STAFF or SUPER_ADMIN from client input.
 */
export async function establishCustomerOrMfaPendingClaims(
  prisma: PrismaClient,
  userId: string,
): Promise<{
  typ: typeof MFA_PENDING_TYP | "session";
  sid?: string;
  challengeId?: string;
  kind?: "CUSTOMER" | "STAFF";
}> {
  const roles = await loadUserRoleNames(prisma, userId);

  if (isStaffRole(roles)) {
    const { challengeId } = await createMfaChallenge(prisma, userId);
    return {
      typ: MFA_PENDING_TYP,
      challengeId,
    };
  }

  if (!roles.includes(ROLE_CUSTOMER) && roles.length === 0) {
    const customerRole = await prisma.role.findUnique({
      where: { name: ROLE_CUSTOMER },
    });
    if (customerRole) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: { userId, roleId: customerRole.id },
        },
        create: { userId, roleId: customerRole.id },
        update: {},
      });
    }
  }

  const control = await createAuthSessionControl(prisma, {
    userId,
    kind: SessionKind.CUSTOMER,
  });

  return {
    typ: "session",
    sid: control.id,
    kind: "CUSTOMER",
  };
}
