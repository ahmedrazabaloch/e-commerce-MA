import type { PrismaClient } from "@/generated/prisma/client";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import {
  AuthorizationError,
  requireStaffPermission,
  type SessionClaims,
} from "@/modules/identity/rbac/authorize";
import { SessionControlError } from "@/modules/identity/session/session-control";

export const DEFAULT_CUSTOMER_PATH = "/";
export const DEFAULT_STAFF_PATH = "/admin";

/** Safe Auth.js / login error code — never includes secrets or PII. */
export const STAFF_ACCESS_DENIED_ERROR = "staff_access_denied";

/** Safe login error code for expired/revoked/idle staff session controls. */
export const STAFF_SESSION_EXPIRED_ERROR = "staff_session_expired";

/** In-admin recovery route when shell access is valid but a section is forbidden. */
export const ADMIN_ACCESS_RESTRICTED_PATH = "/admin/access-restricted";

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
  /** Auth session-control id from the server session — required for Admin authz. */
  sid?: string | null;
};

export type PostLoginDestinationResult =
  | { outcome: "redirect"; path: string }
  | { outcome: "staff_access_denied" }
  | { outcome: "staff_session_expired" };

function toSessionClaims(session: PostLoginSession): SessionClaims {
  return {
    sub: session.userId,
    sid: session.sid,
    typ: session.typ,
  };
}

export type StaffAdminShellAccessResult =
  { ok: true } | { ok: false; reason: "session_invalid" | "denied" };

/**
 * Live Admin shell authorization — JWT STAFF claims alone are never enough.
 */
export async function verifyStaffAdminShellAccess(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<boolean> {
  const result = await inspectStaffAdminShellAccess(prisma, claims);
  return result.ok;
}

/**
 * Distinguishes expired/revoked session controls from other shell denials.
 */
export async function inspectStaffAdminShellAccess(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<StaffAdminShellAccessResult> {
  try {
    await requireStaffPermission(prisma, claims, "admin.access");
    return { ok: true };
  } catch (error: unknown) {
    if (error instanceof SessionControlError) {
      return { ok: false, reason: "session_invalid" };
    }
    if (error instanceof AuthorizationError) {
      return { ok: false, reason: "denied" };
    }
    throw error;
  }
}

/**
 * Server-verified post-login destination. Roles/permissions are never taken
 * from the client. callbackUrl is only a safe relative path preference.
 * Admin destinations require live admin.access (session control + MFA + RBAC).
 */
export async function resolvePostLoginDestination(
  prisma: PrismaClient,
  session: PostLoginSession,
  rawCallbackUrl?: string | null,
): Promise<PostLoginDestinationResult> {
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
    return {
      outcome: "redirect",
      path: withCallbackQuery(mfaPath, callbackForStaff),
    };
  }

  if (session.kind === "STAFF" && session.typ === "session") {
    const preferred = sanitizeCallbackUrl(rawCallbackUrl, DEFAULT_STAFF_PATH);
    const adminTarget =
      preferred === DEFAULT_STAFF_PATH || preferred.startsWith("/admin")
        ? preferred
        : DEFAULT_STAFF_PATH;

    const access = await inspectStaffAdminShellAccess(
      prisma,
      toSessionClaims(session),
    );
    if (!access.ok && access.reason === "session_invalid") {
      return { outcome: "staff_session_expired" };
    }
    if (!access.ok) {
      return { outcome: "staff_access_denied" };
    }
    return { outcome: "redirect", path: adminTarget };
  }

  const preferred = sanitizeCallbackUrl(rawCallbackUrl, DEFAULT_CUSTOMER_PATH);
  if (preferred.startsWith("/admin") || preferred.startsWith("/auth/mfa")) {
    return { outcome: "redirect", path: DEFAULT_CUSTOMER_PATH };
  }
  return { outcome: "redirect", path: preferred };
}

/**
 * Convenience for callers that only handle redirects (throws never).
 * Maps access-denied to the non-looping login recovery URL.
 */
export async function resolvePostLoginRedirectPath(
  prisma: PrismaClient,
  session: PostLoginSession,
  rawCallbackUrl?: string | null,
): Promise<string> {
  const result = await resolvePostLoginDestination(
    prisma,
    session,
    rawCallbackUrl,
  );
  if (result.outcome === "staff_access_denied") {
    return `/auth/login?error=${STAFF_ACCESS_DENIED_ERROR}`;
  }
  if (result.outcome === "staff_session_expired") {
    return `/auth/login?error=${STAFF_SESSION_EXPIRED_ERROR}`;
  }
  return result.path;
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

/** Login URL used when Admin shell authz fails for an existing session. */
export function buildStaffAccessDeniedLoginPath(): string {
  return `/auth/login?error=${STAFF_ACCESS_DENIED_ERROR}`;
}

/** Login URL used when staff session control is expired, revoked, or idle. */
export function buildStaffSessionExpiredLoginPath(): string {
  return `/auth/login?error=${STAFF_SESSION_EXPIRED_ERROR}`;
}
