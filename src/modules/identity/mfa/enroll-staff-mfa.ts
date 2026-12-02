import type { PrismaClient } from "@/generated/prisma/client";
import { SessionKind } from "@/generated/prisma/client";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import type { PendingMfaSession } from "@/modules/identity/mfa/complete-staff-mfa";
import {
  beginStaffMfaEnrollment,
  confirmStaffMfaEnrollment,
  StaffMfaError,
} from "@/modules/identity/mfa/staff-mfa";
import { mintStaffSessionUpgradeToken } from "@/modules/identity/mfa/staff-session-upgrade-token";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";

function requirePendingSession(
  pendingSession: PendingMfaSession,
): asserts pendingSession is PendingMfaSession & {
  userId: string;
  challengeId: string;
} {
  if (pendingSession.typ !== MFA_PENDING_TYP) {
    throw new StaffMfaError("MFA enrollment requires an mfa_pending session.");
  }
  if (!pendingSession.userId || !pendingSession.challengeId) {
    throw new StaffMfaError("MFA pending session is missing identity claims.");
  }
}

/**
 * Begins first-time MFA enrollment using only the server pending session.
 * Client-supplied userId/challengeId are not accepted.
 */
export async function startStaffMfaEnrollmentFromPendingSession(
  prisma: PrismaClient,
  pendingSession: PendingMfaSession,
): Promise<{
  otpauthUrl: string;
  manualEntryKey: string;
  qrSvg: string;
  resumed: boolean;
}> {
  requirePendingSession(pendingSession);
  return beginStaffMfaEnrollment(prisma, {
    userId: pendingSession.userId,
    challengeId: pendingSession.challengeId,
  });
}

/**
 * Confirms enrollment TOTP, issues backup codes, creates STAFF session control,
 * and mints a server-controlled upgrade token (JWT is not client-mutated).
 */
export async function confirmStaffMfaEnrollmentFromPendingSession(
  prisma: PrismaClient,
  pendingSession: PendingMfaSession,
  totpCode: string,
  authSecret: string,
): Promise<{
  userId: string;
  sid: string;
  upgradeToken: string;
  backupCodes: string[];
}> {
  requirePendingSession(pendingSession);

  if (!authSecret) {
    throw new StaffMfaError(
      "AUTH_SECRET is required to complete MFA enrollment.",
    );
  }

  const { backupCodes } = await confirmStaffMfaEnrollment(prisma, {
    userId: pendingSession.userId,
    challengeId: pendingSession.challengeId,
    totpCode,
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
    backupCodes,
  };
}
