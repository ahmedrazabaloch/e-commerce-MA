import { redirect } from "next/navigation";
import type { PrismaClient } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db";
import { authorizeCatalogAdmin } from "@/modules/catalog/admin/authorize-catalog-admin";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import {
  AuthorizationError,
  type SessionClaims,
} from "@/modules/identity/rbac/authorize";
import { SessionControlError } from "@/modules/identity/session/session-control";

export type AdminCatalogPageContext = {
  prisma: PrismaClient;
  claims: SessionClaims;
  actorUserId: string;
};

/**
 * Server-only page guard for /admin routes.
 * Verifies Auth.js session, STAFF control, active profile, verified MFA,
 * and admin.catalog.manage. Does not rely on middleware.
 */
export async function requireAdminCatalogPageAccess(
  callbackPath = "/admin",
): Promise<AdminCatalogPageContext> {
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
    const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
    return { prisma, claims, actorUserId };
  } catch (error: unknown) {
    if (
      error instanceof AuthorizationError ||
      error instanceof SessionControlError
    ) {
      redirect(`/auth/login?callbackUrl=${encodeURIComponent(callbackPath)}`);
    }
    throw error;
  }
}
