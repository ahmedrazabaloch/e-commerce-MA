import type { PrismaClient } from "@/generated/prisma/client";
import { SessionKind } from "@/generated/prisma/client";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import {
  StaffMfaError,
  verifyStaffMfaChallenge,
} from "@/modules/identity/mfa/staff-mfa";
import { mintStaffSessionUpgradeToken } from "@/modules/identity/mfa/staff-session-upgrade-token";
import {
  isStaffRole,
  loadUserRoleNames,
} from "@/modules/identity/rbac/authorize";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";

export interface PendingMfaSession {
  typ: unknown;
  userId: string;
  challengeId: string;
}

export interface CompleteStaffMfaCodes {
  totpCode?: string;
  backupCode?: string;
}

/**
 * Completes staff MFA using only the server-verified pending session identity.
 * Client-supplied userId/challengeId are not accepted by this API.
 */
export async function completeStaffMfaLogin(
  prisma: PrismaClient,
  pendingSession: PendingMfaSession,
  codes: CompleteStaffMfaCodes,
  authSecret: string,
): Promise<{ userId: string; sid: string; upgradeToken: string }> {
  if (pendingSession.typ !== MFA_PENDING_TYP) {
    throw new StaffMfaError("MFA completion requires an mfa_pending session.");
  }

  if (!pendingSession.userId || !pendingSession.challengeId) {
    throw new StaffMfaError("MFA pending session is missing identity claims.");
  }

  if (!codes.totpCode && !codes.backupCode) {
    throw new StaffMfaError("TOTP or backup code is required.");
  }

  if (!authSecret) {
    throw new StaffMfaError("AUTH_SECRET is required to complete MFA.");
  }

  const roles = await loadUserRoleNames(prisma, pendingSession.userId);
  if (!isStaffRole(roles)) {
    throw new StaffMfaError("Staff role required to complete MFA.");
  }

  const profile = await prisma.staffProfile.findUnique({
    where: { userId: pendingSession.userId },
  });
  if (!profile || !profile.isActive) {
    throw new StaffMfaError("Active staff profile required to complete MFA.");
  }

  await verifyStaffMfaChallenge(prisma, {
    userId: pendingSession.userId,
    challengeId: pendingSession.challengeId,
    totpCode: codes.totpCode,
    backupCode: codes.backupCode,
  });

  const control = await createAuthSessionControl(prisma, {
    userId: pendingSession.userId,
    kind: SessionKind.STAFF,
  });

  const upgradeToken = mintStaffSessionUpgradeToken({
    userId: pendingSession.userId,
    sid: control.id,
    secret: authSecret,
  });

  return {
    userId: pendingSession.userId,
    sid: control.id,
    upgradeToken,
  };
}
