"use server";

import { redirect } from "next/navigation";
import { getPrismaClient } from "@/lib/db";
import { auth, signIn } from "@/modules/identity/auth";
import { requireAuthSecret } from "@/modules/identity/auth-config";
import {
  DEFAULT_STAFF_PATH,
  sanitizeCallbackUrl,
} from "@/modules/identity/auth-redirect";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { completeStaffMfaLogin } from "@/modules/identity/mfa/complete-staff-mfa";
import { StaffMfaError } from "@/modules/identity/mfa/staff-mfa";

export interface CompleteStaffMfaActionInput {
  totpCode?: string;
  backupCode?: string;
  callbackUrl?: string | null;
}

/**
 * Server Action: binds MFA completion to the authenticated mfa_pending session.
 * Client may supply only TOTP/backup codes — never userId or challengeId.
 * Redirects to a sanitized callback (default /admin) after upgrade.
 */
export async function completeStaffMfaAction(
  input: CompleteStaffMfaActionInput,
): Promise<void> {
  const session = await auth();

  if (
    !session ||
    session.typ !== MFA_PENDING_TYP ||
    !session.user?.id ||
    !session.challengeId
  ) {
    throw new StaffMfaError(
      "MFA completion requires an authenticated mfa_pending session.",
    );
  }

  const authSecret = requireAuthSecret();

  const prisma = getPrismaClient();
  const result = await completeStaffMfaLogin(
    prisma,
    {
      typ: session.typ,
      userId: session.user.id,
      challengeId: session.challengeId,
    },
    {
      totpCode: input.totpCode,
      backupCode: input.backupCode,
    },
    authSecret,
  );

  await signIn("mfa-upgrade", {
    upgradeToken: result.upgradeToken,
    redirect: false,
  });

  const destination = sanitizeCallbackUrl(
    input.callbackUrl,
    DEFAULT_STAFF_PATH,
  );
  const safeStaffDestination =
    destination === DEFAULT_STAFF_PATH || destination.startsWith("/admin")
      ? destination
      : DEFAULT_STAFF_PATH;

  redirect(safeStaffDestination);
}
