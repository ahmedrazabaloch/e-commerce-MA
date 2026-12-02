import { redirect } from "next/navigation";
import type { PrismaClient } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { buildStaffAccessDeniedLoginPath } from "@/modules/identity/auth-redirect";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import {
  AuthorizationError,
  requireStaffPermission,
  type SessionClaims,
} from "@/modules/identity/rbac/authorize";
import { SessionControlError } from "@/modules/identity/session/session-control";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";

export type AdminShellPageContext = {
  prisma: PrismaClient;
  claims: SessionClaims;
  actorUserId: string;
};

export type AdminHomepagePageContext = AdminShellPageContext;

/**
 * Server-only page guard for the admin shell.
 * Requires Auth.js session, staff control, MFA, and admin.access.
 * Section pages must still enforce their own permission (catalog/homepage/…).
 */
export async function requireAdminShellPageAccess(
  callbackPath = "/admin",
): Promise<AdminShellPageContext> {
  const session = await auth();
  const claims = sessionClaimsFromAuthSession(session);

  if (!claims.sub) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }

  if (claims.typ === MFA_PENDING_TYP) {
    redirect(`/auth/mfa?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }

  const prisma = getPrismaClient();

  try {
    const { userId } = await requireStaffPermission(
      prisma,
      claims,
      "admin.access",
    );
    return { prisma, claims, actorUserId: userId };
  } catch (error: unknown) {
    if (
      error instanceof AuthorizationError ||
      error instanceof SessionControlError
    ) {
      // Do not bounce back with an /admin callback — that caused login↔admin loops.
      redirect(buildStaffAccessDeniedLoginPath());
    }
    throw error;
  }
}

/**
 * Server-only page guard for homepage hero admin routes.
 * Enforces admin.homepage.manage via authorizeHomepageAdmin.
 */
export async function requireAdminHomepagePageAccess(
  callbackPath = "/admin/homepage/hero",
): Promise<AdminHomepagePageContext> {
  const session = await auth();
  const claims = sessionClaimsFromAuthSession(session);

  if (!claims.sub) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }

  if (claims.typ === MFA_PENDING_TYP) {
    redirect(`/auth/mfa?callbackUrl=${encodeURIComponent(callbackPath)}`);
  }

  const prisma = getPrismaClient();

  try {
    const { actorUserId } = await authorizeHomepageAdmin(prisma, claims);
    return { prisma, claims, actorUserId };
  } catch (error: unknown) {
    if (
      error instanceof AuthorizationError ||
      error instanceof SessionControlError
    ) {
      redirect(buildStaffAccessDeniedLoginPath());
    }
    throw error;
  }
}
