import type { PrismaClient } from "@/generated/prisma/client";
import { redactAuthLogMessage } from "@/modules/identity/auth-error-messages";

export type GoogleTrustProfile = {
  email?: string | null;
  email_verified?: boolean | string | null;
  hd?: string | null;
};

export type GoogleTrustDecision =
  { trusted: true } | { trusted: false; reason: string };

export type PersistTrustedGoogleEmailResult = {
  updated: boolean;
  reason?: string;
};

/** Normalize emails for comparison (NFKC + lowercase + trim). */
export function normalizeEmailAddress(email: string): string {
  return email.normalize("NFKC").toLowerCase().trim();
}

/**
 * Extract trust-relevant fields from the raw Google OIDC/OAuth profile only.
 * Never reads client or JWT verification claims.
 */
export function asGoogleTrustProfile(profile: unknown): GoogleTrustProfile {
  if (!profile || typeof profile !== "object") {
    return {};
  }
  const record = profile as Record<string, unknown>;
  return {
    email: typeof record.email === "string" ? record.email : null,
    email_verified:
      typeof record.email_verified === "boolean" ||
      typeof record.email_verified === "string"
        ? record.email_verified
        : null,
    hd: typeof record.hd === "string" ? record.hd : null,
  };
}

function isGmailAddress(email: string): boolean {
  const normalized = normalizeEmailAddress(email);
  return (
    normalized.endsWith("@gmail.com") || normalized.endsWith("@googlemail.com")
  );
}

function emailDomain(email: string): string | null {
  const normalized = normalizeEmailAddress(email);
  const at = normalized.lastIndexOf("@");
  if (at <= 0 || at === normalized.length - 1) {
    return null;
  }
  return normalized.slice(at + 1);
}

function coerceEmailVerifiedFlag(
  value: GoogleTrustProfile["email_verified"],
): boolean {
  return value === true || value === "true";
}

/**
 * Server-side Google trust policy for persisting User.emailVerified.
 * Never trusts client-supplied verification. Requires provider profile.email_verified.
 */
export function evaluateGoogleTrustedEmailVerification(input: {
  profile: GoogleTrustProfile;
  authenticatedUserEmail: string;
}): GoogleTrustDecision {
  const userEmail = normalizeEmailAddress(input.authenticatedUserEmail);
  if (!userEmail || !userEmail.includes("@")) {
    return { trusted: false, reason: "authenticated_email_invalid" };
  }

  const profileEmailRaw = input.profile.email;
  if (!profileEmailRaw || typeof profileEmailRaw !== "string") {
    return { trusted: false, reason: "profile_email_missing" };
  }

  const profileEmail = normalizeEmailAddress(profileEmailRaw);
  if (profileEmail !== userEmail) {
    return { trusted: false, reason: "email_mismatch" };
  }

  if (!coerceEmailVerifiedFlag(input.profile.email_verified)) {
    return { trusted: false, reason: "email_unverified_by_google" };
  }

  if (isGmailAddress(profileEmail)) {
    return { trusted: true };
  }

  const hdRaw = input.profile.hd;
  if (!hdRaw || typeof hdRaw !== "string") {
    return { trusted: false, reason: "workspace_hd_missing" };
  }

  const hd = normalizeEmailAddress(hdRaw);
  const domain = emailDomain(profileEmail);
  if (!domain || hd !== domain) {
    return { trusted: false, reason: "workspace_hd_mismatch" };
  }

  return { trusted: true };
}

/**
 * Persists User.emailVerified when Google trust policy passes.
 * Uses a conditional update so concurrent sign-ins cannot downgrade verification.
 * Returns whether a write occurred.
 */
export async function persistTrustedGoogleEmailVerification(
  prisma: PrismaClient,
  input: {
    userId: string;
    authenticatedUserEmail: string;
    profile: GoogleTrustProfile;
  },
): Promise<PersistTrustedGoogleEmailResult> {
  const decision = evaluateGoogleTrustedEmailVerification({
    profile: input.profile,
    authenticatedUserEmail: input.authenticatedUserEmail,
  });

  if (!decision.trusted) {
    return { updated: false, reason: decision.reason };
  }

  const existing = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { email: true, emailVerified: true },
  });

  if (!existing?.email) {
    return { updated: false, reason: "user_missing" };
  }

  if (
    normalizeEmailAddress(existing.email) !==
    normalizeEmailAddress(input.authenticatedUserEmail)
  ) {
    return { updated: false, reason: "stored_email_mismatch" };
  }

  if (existing.emailVerified !== null) {
    return { updated: false, reason: "already_verified" };
  }

  const verifiedAt = new Date();
  const result = await prisma.user.updateMany({
    where: {
      id: input.userId,
      emailVerified: null,
    },
    data: { emailVerified: verifiedAt },
  });

  if (result.count === 0) {
    return { updated: false, reason: "already_verified_or_race" };
  }

  return { updated: true };
}

/**
 * Auth.js events.signIn message shape used for Google trusted-email persistence.
 * Intentionally ignores user.emailVerified / JWT claims for trust decisions.
 */
export type GoogleTrustedEmailSignInEventMessage = {
  user: {
    id?: string | null;
    email?: string | null;
    emailVerified?: Date | string | null;
  };
  account?: { provider?: string | null } | null;
  profile?: unknown;
  isNewUser?: boolean;
};

export type GoogleTrustedEmailSignInEventResult = {
  handled: boolean;
  updated: boolean;
  reason?: string;
};

/**
 * Persistence entry point for Auth.js `events.signIn`.
 * Runs after handleLoginOrRegister has resolved the database user.
 * Fail-closed for verification: errors leave emailVerified unchanged and never
 * abort the sign-in by throwing.
 */
export async function handleGoogleTrustedEmailSignInEvent(
  prisma: PrismaClient,
  message: GoogleTrustedEmailSignInEventMessage,
): Promise<GoogleTrustedEmailSignInEventResult> {
  try {
    if (message.account?.provider !== "google") {
      return { handled: false, updated: false, reason: "not_google" };
    }

    if (
      typeof message.user.id !== "string" ||
      typeof message.user.email !== "string"
    ) {
      return {
        handled: true,
        updated: false,
        reason: "missing_user_identity",
      };
    }

    const result = await persistTrustedGoogleEmailVerification(prisma, {
      userId: message.user.id,
      authenticatedUserEmail: message.user.email,
      profile: asGoogleTrustProfile(message.profile),
    });

    return { handled: true, updated: result.updated, reason: result.reason };
  } catch (error: unknown) {
    const raw =
      error instanceof Error ? error.message : "google_trusted_email_persist";
    console.error(`[auth][google-trusted-email] ${redactAuthLogMessage(raw)}`);
    return { handled: true, updated: false, reason: "persist_failed" };
  }
}
