"use server";

import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { consumeRateLimit } from "@/modules/identity/rate-limit";
import {
  adminCancelAppointmentRequest,
  adminConfirmAppointmentRequest,
  adminGetAppointmentRequest,
  adminListAppointmentRequests,
  adminRejectAppointmentRequest,
  type AppointmentStatusFilter,
} from "@/modules/storefront/appointments/admin-service";
import {
  appointmentAdminOk,
  mapAppointmentAdminError,
  type AppointmentAdminMutationPayload,
  type AppointmentAdminResult,
} from "@/modules/storefront/appointments/admin-result";
import { authorizeAppointmentAdmin } from "@/modules/storefront/appointments/authorize-appointment-admin";
import {
  APPOINTMENT_ADMIN_MUTATION_RATE_LIMIT,
  APPOINTMENT_ADMIN_MUTATION_RATE_WINDOW_MS,
} from "@/modules/storefront/appointments/constants";
import type { AppointmentRequestAdminDto } from "@/modules/storefront/appointments/dto";

async function withAppointmentAdminSession<T>(
  run: (
    prisma: ReturnType<typeof getPrismaClient>,
    claims: ReturnType<typeof sessionClaimsFromAuthSession>,
  ) => Promise<T>,
  options?: { mutate?: boolean },
): Promise<AppointmentAdminResult<T>> {
  try {
    const prisma = getPrismaClient();
    const session = await auth();
    const claims = sessionClaimsFromAuthSession(session);
    if (!claims.sub) {
      throw new AuthorizationError("Authentication required.");
    }
    const { actorUserId } = await authorizeAppointmentAdmin(prisma, claims);
    if (options?.mutate) {
      await consumeRateLimit(prisma, {
        bucketKey: `admin-appointments-mut:${actorUserId}`,
        limit: APPOINTMENT_ADMIN_MUTATION_RATE_LIMIT,
        windowMs: APPOINTMENT_ADMIN_MUTATION_RATE_WINDOW_MS,
      });
    }
    const data = await run(prisma, claims);
    return appointmentAdminOk(data);
  } catch (error: unknown) {
    return mapAppointmentAdminError(error);
  }
}

export async function listAppointmentRequestsAdminAction(input?: {
  status?: AppointmentStatusFilter;
  take?: number;
  skip?: number;
}): Promise<AppointmentAdminResult<AppointmentRequestAdminDto[]>> {
  return withAppointmentAdminSession((prisma, claims) =>
    adminListAppointmentRequests(prisma, claims, input),
  );
}

export async function getAppointmentRequestAdminAction(input: {
  appointmentId: string;
}): Promise<AppointmentAdminResult<AppointmentRequestAdminDto>> {
  return withAppointmentAdminSession((prisma, claims) =>
    adminGetAppointmentRequest(prisma, claims, input.appointmentId),
  );
}

export async function confirmAppointmentRequestAdminAction(input: {
  appointmentId: string;
  adminNote?: string | null;
}): Promise<AppointmentAdminResult<AppointmentAdminMutationPayload>> {
  return withAppointmentAdminSession(
    (prisma, claims) =>
      adminConfirmAppointmentRequest(prisma, claims, {
        appointmentId: input.appointmentId,
        adminNote: input.adminNote,
      }),
    { mutate: true },
  );
}

export async function rejectAppointmentRequestAdminAction(input: {
  appointmentId: string;
  adminNote?: string | null;
}): Promise<AppointmentAdminResult<AppointmentAdminMutationPayload>> {
  return withAppointmentAdminSession(
    (prisma, claims) =>
      adminRejectAppointmentRequest(prisma, claims, {
        appointmentId: input.appointmentId,
        adminNote: input.adminNote,
      }),
    { mutate: true },
  );
}

export async function cancelAppointmentRequestAdminAction(input: {
  appointmentId: string;
  adminNote?: string | null;
}): Promise<AppointmentAdminResult<AppointmentAdminMutationPayload>> {
  return withAppointmentAdminSession(
    (prisma, claims) =>
      adminCancelAppointmentRequest(prisma, claims, {
        appointmentId: input.appointmentId,
        adminNote: input.adminNote,
      }),
    { mutate: true },
  );
}
