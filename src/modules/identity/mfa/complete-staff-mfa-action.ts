"use server";

import { getPrismaClient } from "@/lib/db";
import { auth, signIn } from "@/modules/identity/auth";
import {
  AuthConfigurationError,
  requireAuthSecret,
} from "@/modules/identity/auth-config";
import { redactAuthLogMessage } from "@/modules/identity/auth-error-messages";
import {
  DEFAULT_STAFF_PATH,
  sanitizeCallbackUrl,
} from "@/modules/identity/auth-redirect";
import { setAuthToastFlash } from "@/modules/identity/auth-toast-flash";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { completeStaffMfaLogin } from "@/modules/identity/mfa/complete-staff-mfa";
import { StaffMfaError } from "@/modules/identity/mfa/staff-mfa";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";

export interface CompleteStaffMfaActionInput {
  totpCode?: string;
  backupCode?: string;
  callbackUrl?: string | null;
}

export type CompleteStaffMfaActionResult =
  | { ok: true; redirectTo: string }
  | {
      ok: false;
      error: string;
      code: "VALIDATION" | "RATE_LIMITED" | "INTERNAL";
    };

const MFA_GENERIC_FAILURE = "Unable to verify MFA right now. Please try again.";

function isNextRedirectError(error: unknown): boolean {
  if (error === null || typeof error !== "object") {
    return false;
  }
  if (!("digest" in error)) {
    return false;
  }
  const digest = (error as { digest?: unknown }).digest;
  return typeof digest === "string" && digest.startsWith("NEXT_REDIRECT");
}

function mapCompleteStaffMfaFailure(
  error: unknown,
): CompleteStaffMfaActionResult {
  if (error instanceof AuthRateLimitedError) {
    return {
      ok: false,
      error: error.message,
      code: "RATE_LIMITED",
    };
  }

  if (error instanceof StaffMfaError) {
    return {
      ok: false,
      error: error.message,
      code: "VALIDATION",
    };
  }

  if (error instanceof AuthConfigurationError) {
    return {
      ok: false,
      error: MFA_GENERIC_FAILURE,
      code: "INTERNAL",
    };
  }

  const raw =
    error instanceof Error ? error.message : "Unexpected MFA completion error.";
  console.error(`[auth][mfa-complete] ${redactAuthLogMessage(raw)}`);

  return {
    ok: false,
    error: MFA_GENERIC_FAILURE,
    code: "INTERNAL",
  };
}

/**
 * Server Action: binds MFA completion to the authenticated mfa_pending session.
 * Client may supply only TOTP/backup codes — never userId or challengeId.
 * Expected failures return a typed result; success returns an explicit redirectTo
 * after setting a one-time toast flash (client navigates immediately).
 */
export async function completeStaffMfaAction(
  input: CompleteStaffMfaActionInput,
): Promise<CompleteStaffMfaActionResult> {
  try {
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

    await setAuthToastFlash("mfa_verified");
    return { ok: true, redirectTo: safeStaffDestination };
  } catch (error: unknown) {
    // Preserve framework redirect control-flow if a dependency emits it.
    // Clients never inspect digest strings; they only handle typed results.
    if (isNextRedirectError(error)) {
      throw error;
    }
    return mapCompleteStaffMfaFailure(error);
  }
}
