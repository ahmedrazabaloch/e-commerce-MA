import type { PrismaClient } from "@/generated/prisma/client";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";

export const DEFAULT_CUSTOMER_PATH = "/";
export const DEFAULT_STAFF_PATH = "/admin";

/**
 * Accepts only same-origin relative paths. Rejects open redirects and
 * protocol-relative URLs. Privilege is never inferred from the callback.
 */
export function sanitizeCallbackUrl(
  raw: string | null | undefined,
  fallback = DEFAULT_CUSTOMER_PATH,
): string {
  if (!raw || typeof raw !== "string") {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }

  if (trimmed.includes("://") || trimmed.includes("\\")) {
    return fallback;
  }

  // User-supplied callback destinations must not loop through auth entry pages.
  if (
    trimmed === "/auth/login" ||
    trimmed.startsWith("/auth/login?") ||
    trimmed === "/auth/continue" ||
    trimmed.startsWith("/auth/continue?") ||
    trimmed === "/auth/verify-request" ||
    trimmed.startsWith("/auth/verify-request?")
  ) {
    return fallback;
  }

  return trimmed;
}

/**
 * Sanitizes Auth.js redirect targets (may include /auth/continue and MFA paths).
 * Still rejects open redirects; does not grant privileges.
 */
export function sanitizeAuthJsRedirectPath(
  raw: string | null | undefined,
  fallback = DEFAULT_CUSTOMER_PATH,
): string {
  if (!raw || typeof raw !== "string") {
    return fallback;
  }

  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }

  if (trimmed.includes("://") || trimmed.includes("\\")) {
    return fallback;
  }

  return trimmed;
}

function withCallbackQuery(path: string, callbackUrl: string): string {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}callbackUrl=${encodeURIComponent(callbackUrl)}`;
}

export type PostLoginSession = {
  typ?: typeof MFA_PENDING_TYP | "session";
  kind?: "CUSTOMER" | "STAFF";
  userId: string;
};

/**
 * Server-verified post-login destination. Roles/permissions are never taken
 * from the client. callbackUrl is only a safe relative path preference.
 */
export async function resolvePostLoginDestination(
  prisma: PrismaClient,
  session: PostLoginSession,
  rawCallbackUrl?: string | null,
): Promise<string> {
  if (session.typ === MFA_PENDING_TYP) {
    const mfa = await prisma.staffMfa.findUnique({
      where: { userId: session.userId },
      select: { verifiedAt: true },
    });
    const mfaPath =
      !mfa || mfa.verifiedAt === null ? "/auth/mfa/enroll" : "/auth/mfa";
    const callbackForStaff = sanitizeCallbackUrl(
      rawCallbackUrl,
      DEFAULT_STAFF_PATH,
    );
    return withCallbackQuery(mfaPath, callbackForStaff);
  }

  if (session.kind === "STAFF" && session.typ === "session") {
    const preferred = sanitizeCallbackUrl(rawCallbackUrl, DEFAULT_STAFF_PATH);
    if (preferred === DEFAULT_STAFF_PATH || preferred.startsWith("/admin")) {
      return preferred;
    }
    return DEFAULT_STAFF_PATH;
  }

  const preferred = sanitizeCallbackUrl(rawCallbackUrl, DEFAULT_CUSTOMER_PATH);
  if (preferred.startsWith("/admin") || preferred.startsWith("/auth/mfa")) {
    return DEFAULT_CUSTOMER_PATH;
  }
  return preferred;
}

export function buildAuthContinuePath(rawCallbackUrl?: string | null): string {
  const safe = sanitizeCallbackUrl(rawCallbackUrl, DEFAULT_CUSTOMER_PATH);
  if (safe === DEFAULT_CUSTOMER_PATH) {
    return "/auth/continue";
  }
  return withCallbackQuery("/auth/continue", safe);
}

export function buildLoginPath(rawCallbackUrl?: string | null): string {
  const safe = sanitizeCallbackUrl(rawCallbackUrl, DEFAULT_CUSTOMER_PATH);
  if (safe === DEFAULT_CUSTOMER_PATH) {
    return "/auth/login";
  }
  return withCallbackQuery("/auth/login", safe);
}
