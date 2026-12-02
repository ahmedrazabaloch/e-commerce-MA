"use server";

import { getPrismaClient } from "@/lib/db";
import { auth, signIn } from "@/modules/identity/auth";
import { requireAuthSecret } from "@/modules/identity/auth-config";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import {
  confirmStaffMfaEnrollmentFromPendingSession,
  startStaffMfaEnrollmentFromPendingSession,
} from "@/modules/identity/mfa/enroll-staff-mfa";
import { StaffMfaError } from "@/modules/identity/mfa/staff-mfa";

async function requirePendingAuthSession(): Promise<{
  userId: string;
  challengeId: string;
  typ: typeof MFA_PENDING_TYP;
}> {
  const session = await auth();

  if (
    !session ||
    session.typ !== MFA_PENDING_TYP ||
    !session.user?.id ||
    !session.challengeId
  ) {
    throw new StaffMfaError(
      "MFA enrollment requires an authenticated mfa_pending session.",
    );
  }

  return {
    userId: session.user.id,
    challengeId: session.challengeId,
    typ: MFA_PENDING_TYP,
  };
}

export type BeginEnrollmentActionResult =
  | {
      ok: true;
      otpauthUrl: string;
      manualEntryKey: string;
      qrSvg: string;
      resumed: boolean;
    }
  | { ok: false; error: string };

export type ConfirmEnrollmentActionResult =
  | {
      ok: true;
      backupCodes: string[];
    }
  | { ok: false; error: string };

/**
 * Loads or creates pending MFA enrollment material for the authenticated
 * mfa_pending session. Never accepts client userId/challengeId.
 */
export async function beginStaffMfaEnrollmentAction(): Promise<BeginEnrollmentActionResult> {
  try {
    const pending = await requirePendingAuthSession();
    const prisma = getPrismaClient();
    const started = await startStaffMfaEnrollmentFromPendingSession(prisma, {
      typ: pending.typ,
      userId: pending.userId,
      challengeId: pending.challengeId,
    });
    return { ok: true, ...started };
  } catch (error: unknown) {
    const message =
      error instanceof StaffMfaError
        ? error.message
        : "Unable to start MFA enrollment.";
    return { ok: false, error: message };
  }
}

/**
 * Confirms TOTP, activates MFA, shows backup codes once, and upgrades the
 * session via the server-controlled mfa-upgrade provider.
 */
export async function confirmStaffMfaEnrollmentAction(input: {
  totpCode?: string;
}): Promise<ConfirmEnrollmentActionResult> {
  try {
    const pending = await requirePendingAuthSession();
    const totpCode = input.totpCode?.trim() ?? "";
    if (!totpCode) {
      throw new StaffMfaError("TOTP code is required.");
    }

    let authSecret: string;
    try {
      authSecret = requireAuthSecret();
    } catch {
      throw new StaffMfaError(
        "AUTH_SECRET is required to complete MFA enrollment.",
      );
    }

    const prisma = getPrismaClient();
    const result = await confirmStaffMfaEnrollmentFromPendingSession(
      prisma,
      {
        typ: pending.typ,
        userId: pending.userId,
        challengeId: pending.challengeId,
      },
      totpCode,
      authSecret,
    );

    await signIn("mfa-upgrade", {
      upgradeToken: result.upgradeToken,
      redirect: false,
    });

    return { ok: true, backupCodes: result.backupCodes };
  } catch (error: unknown) {
    const message =
      error instanceof StaffMfaError
        ? error.message
        : "Unable to confirm MFA enrollment.";
    return { ok: false, error: message };
  }
}
