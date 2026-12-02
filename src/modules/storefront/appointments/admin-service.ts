import type {
  AppointmentRequest,
  AppointmentRequestStatus,
  AuditEventType,
  PrismaClient,
} from "@/generated/prisma/client";
import { APPOINTMENT_ADMIN_NOTE_MAX } from "@/modules/storefront/appointments/constants";
import { recordAppointmentAudit } from "@/modules/storefront/appointments/audit";
import {
  toAppointmentRequestAdminDto,
  type AppointmentRequestAdminDto,
} from "@/modules/storefront/appointments/dto";
import { sendCustomerAppointmentStatusNotification } from "@/modules/storefront/appointments/emails";
import { AppointmentDomainError } from "@/modules/storefront/appointments/errors";
import { sanitizeEmailHeaderValue } from "@/modules/storefront/appointments/html";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";
import { authorizeAppointmentAdmin } from "@/modules/storefront/appointments/authorize-appointment-admin";

export type AppointmentStatusFilter = AppointmentRequestStatus | "ALL";

export type AdminAppointmentMutationResult = {
  appointment: AppointmentRequestAdminDto;
  emailDeliveryWarning: string | null;
};

type TransitionTarget = "CONFIRMED" | "REJECTED" | "CANCELLED";

function formatPreferredDateLabel(value: Date): string {
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, "0");
  const d = String(value.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function normalizeAdminNote(raw: string | null | undefined): string | null {
  if (raw === undefined || raw === null) {
    return null;
  }
  const cleaned = sanitizeEmailHeaderValue(raw).slice(
    0,
    APPOINTMENT_ADMIN_NOTE_MAX,
  );
  return cleaned.length > 0 ? cleaned : null;
}

function assertActor(actorUserId: string | undefined): string {
  if (!actorUserId) {
    throw new AppointmentDomainError(
      "ACTOR_REQUIRED",
      "A verified staff actor is required.",
    );
  }
  return actorUserId;
}

function allowedFromStatuses(
  target: TransitionTarget,
): AppointmentRequestStatus[] {
  if (target === "CONFIRMED" || target === "REJECTED") {
    return ["PENDING"];
  }
  return ["PENDING", "CONFIRMED"];
}

function auditTypeFor(target: TransitionTarget): AuditEventType {
  if (target === "CONFIRMED") {
    return "APPOINTMENT_REQUEST_CONFIRMED";
  }
  if (target === "REJECTED") {
    return "APPOINTMENT_REQUEST_REJECTED";
  }
  return "APPOINTMENT_REQUEST_CANCELLED";
}

function emailWarningFor(result: {
  status: string;
  errorCode?: string;
}): string | null {
  if (result.status === "SENT") {
    return null;
  }
  if (result.status === "SKIPPED") {
    return "Status updated, but the customer notification email was skipped (SMTP is not configured).";
  }
  return "Status updated, but the customer notification email could not be delivered. The appointment status was kept.";
}

async function transitionAppointmentStatus(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    appointmentId: string;
    target: TransitionTarget;
    adminNote?: string | null;
    skipEmail?: boolean;
  },
): Promise<AdminAppointmentMutationResult> {
  const { actorUserId } = await authorizeAppointmentAdmin(prisma, claims);
  const actor = assertActor(actorUserId);
  const appointmentId = input.appointmentId.trim();
  if (!appointmentId) {
    throw new AppointmentDomainError(
      "VALIDATION",
      "Appointment id is required.",
    );
  }

  const adminNote = normalizeAdminNote(input.adminNote);
  const fromStatuses = allowedFromStatuses(input.target);

  const existing = await prisma.appointmentRequest.findUnique({
    where: { id: appointmentId },
  });
  if (!existing) {
    throw new AppointmentDomainError(
      "NOT_FOUND",
      "Appointment request not found.",
    );
  }

  if (!fromStatuses.includes(existing.status)) {
    throw new AppointmentDomainError(
      "INVALID_TRANSITION",
      `Cannot move an appointment from ${existing.status} to ${input.target}.`,
    );
  }

  const fromStatus = existing.status;
  const reviewedAt = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.appointmentRequest.updateMany({
      where: {
        id: appointmentId,
        status: fromStatus,
      },
      data: {
        status: input.target,
        adminNote,
        reviewedAt,
        reviewedByUserId: actor,
        statusNotifyEmailStatus: "PENDING",
        statusNotifyEmailErrorCode: null,
      },
    });

    if (result.count !== 1) {
      throw new AppointmentDomainError(
        "CONFLICT",
        "This appointment was updated by another staff member. Refresh and try again.",
      );
    }

    const row = await tx.appointmentRequest.findUniqueOrThrow({
      where: { id: appointmentId },
    });

    await recordAppointmentAudit(tx, {
      type: auditTypeFor(input.target),
      actorUserId: actor,
      metadata: {
        appointmentRequestId: row.id,
        fromStatus,
        toStatus: input.target,
        hasAdminNote: Boolean(adminNote),
      },
    });

    return row;
  });

  if (input.skipEmail) {
    return {
      appointment: toAppointmentRequestAdminDto(updated),
      emailDeliveryWarning: null,
    };
  }

  const emailResult = await sendCustomerAppointmentStatusNotification({
    requestId: updated.id,
    customerName: updated.customerName,
    email: updated.email,
    phone: updated.phone,
    preferredDateLabel: formatPreferredDateLabel(updated.preferredDate),
    preferredTimeRange: updated.preferredTimeRange,
    purpose: updated.purpose,
    message: updated.message,
    status: input.target,
    adminNote,
  });

  const refreshed = await prisma.appointmentRequest.update({
    where: { id: updated.id },
    data: {
      statusNotifyEmailStatus: emailResult.status,
      statusNotifyEmailErrorCode:
        emailResult.status === "SENT" ? null : emailResult.errorCode,
    },
  });

  return {
    appointment: toAppointmentRequestAdminDto(refreshed),
    emailDeliveryWarning: emailWarningFor(emailResult),
  };
}

export async function adminListAppointmentRequests(
  prisma: PrismaClient,
  claims: SessionClaims,
  options?: {
    status?: AppointmentStatusFilter;
    take?: number;
    skip?: number;
  },
): Promise<AppointmentRequestAdminDto[]> {
  await authorizeAppointmentAdmin(prisma, claims);

  const take = Math.min(Math.max(options?.take ?? 50, 1), 100);
  const skip = Math.max(options?.skip ?? 0, 0);
  const status =
    options?.status && options.status !== "ALL" ? options.status : undefined;

  const rows = await prisma.appointmentRequest.findMany({
    where: status ? { status } : undefined,
    orderBy: [{ createdAt: "desc" }],
    take,
    skip,
  });

  return rows.map(toAppointmentRequestAdminDto);
}

export async function adminGetAppointmentRequest(
  prisma: PrismaClient,
  claims: SessionClaims,
  appointmentId: string,
): Promise<AppointmentRequestAdminDto> {
  await authorizeAppointmentAdmin(prisma, claims);

  const row = await prisma.appointmentRequest.findUnique({
    where: { id: appointmentId },
  });
  if (!row) {
    throw new AppointmentDomainError(
      "NOT_FOUND",
      "Appointment request not found.",
    );
  }
  return toAppointmentRequestAdminDto(row);
}

export async function adminConfirmAppointmentRequest(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    appointmentId: string;
    adminNote?: string | null;
    skipEmail?: boolean;
  },
): Promise<AdminAppointmentMutationResult> {
  return transitionAppointmentStatus(prisma, claims, {
    ...input,
    target: "CONFIRMED",
  });
}

export async function adminRejectAppointmentRequest(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    appointmentId: string;
    adminNote?: string | null;
    skipEmail?: boolean;
  },
): Promise<AdminAppointmentMutationResult> {
  return transitionAppointmentStatus(prisma, claims, {
    ...input,
    target: "REJECTED",
  });
}

export async function adminCancelAppointmentRequest(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    appointmentId: string;
    adminNote?: string | null;
    skipEmail?: boolean;
  },
): Promise<AdminAppointmentMutationResult> {
  return transitionAppointmentStatus(prisma, claims, {
    ...input,
    target: "CANCELLED",
  });
}

/** Test helper: creates a PENDING row without emails. */
export async function createPendingAppointmentFixture(
  prisma: PrismaClient,
  overrides?: Partial<
    Pick<
      AppointmentRequest,
      | "customerName"
      | "email"
      | "phone"
      | "preferredTimeRange"
      | "purpose"
      | "message"
      | "idempotencyKey"
    >
  > & { preferredDate?: Date },
): Promise<AppointmentRequest> {
  const preferredDate =
    overrides?.preferredDate ?? new Date(Date.UTC(2099, 0, 15));

  return prisma.appointmentRequest.create({
    data: {
      idempotencyKey:
        overrides?.idempotencyKey ??
        `admin-fix-${crypto.randomUUID().replace(/-/g, "")}`,
      customerName: overrides?.customerName ?? "Fixture Customer",
      email: overrides?.email ?? "fixture.customer@example.com",
      phone: overrides?.phone ?? "+92 300 0000000",
      preferredDate,
      preferredTimeRange: overrides?.preferredTimeRange ?? "11:00 AM – 1:00 PM",
      purpose: overrides?.purpose ?? "GENERAL",
      message: overrides?.message ?? null,
      status: "PENDING",
    },
  });
}
