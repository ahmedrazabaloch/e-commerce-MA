import { redirect } from "next/navigation";
import type { PrismaClient } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { buildStaffAccessDeniedLoginPath } from "@/modules/identity/auth-redirect";
import {
  AuthorizationError,
  type SessionClaims,
} from "@/modules/identity/rbac/authorize";
import { SessionControlError } from "@/modules/identity/session/session-control";
import { authorizeAppointmentAdmin } from "@/modules/storefront/appointments/authorize-appointment-admin";

export type AdminAppointmentsPageContext = {
  prisma: PrismaClient;
  claims: SessionClaims;
  actorUserId: string;
};

/**
 * Server-only page guard for appointment admin routes.
 * Enforces admin.appointments.manage via authorizeAppointmentAdmin.
 */
export async function requireAdminAppointmentsPageAccess(
  callbackPath = "/admin/appointments",
): Promise<AdminAppointmentsPageContext> {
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
    const { actorUserId } = await authorizeAppointmentAdmin(prisma, claims);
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
