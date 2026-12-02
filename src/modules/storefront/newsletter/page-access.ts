import { redirect } from "next/navigation";
import type { PrismaClient } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { redirectForAdminSectionAccessFailure } from "@/modules/identity/rbac/admin-access-recovery";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";
import { authorizeNewsletterAdmin } from "@/modules/storefront/newsletter/authorize-newsletter-admin";

export type AdminNewsletterPageContext = {
  prisma: PrismaClient;
  claims: SessionClaims;
  actorUserId: string;
};

/**
 * Server-only page guard for newsletter admin routes.
 * Enforces admin.newsletter.manage via authorizeNewsletterAdmin.
 */
export async function requireAdminNewsletterPageAccess(
  callbackPath = "/admin/newsletter",
): Promise<AdminNewsletterPageContext> {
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
    const { actorUserId } = await authorizeNewsletterAdmin(prisma, claims);
    return { prisma, claims, actorUserId };
  } catch (error: unknown) {
    redirectForAdminSectionAccessFailure(error);
  }
}
