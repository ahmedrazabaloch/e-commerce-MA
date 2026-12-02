import type {
  AppointmentEmailDeliveryStatus,
  AppointmentRequest,
  PrismaClient,
} from "@/generated/prisma/client";
import {
  APPOINTMENT_EMAIL_RATE_LIMIT,
  APPOINTMENT_EMAIL_RATE_WINDOW_MS,
  APPOINTMENT_IP_RATE_LIMIT,
  APPOINTMENT_IP_RATE_WINDOW_MS,
} from "@/modules/storefront/appointments/constants";
import { recordAppointmentAudit } from "@/modules/storefront/appointments/audit";
import {
  sendBusinessAppointmentNotification,
  sendCustomerAppointmentAcknowledgement,
  type AppointmentEmailPayload,
} from "@/modules/storefront/appointments/emails";
import {
  parseCreateAppointmentRequestInput,
  type ParsedAppointmentRequestInput,
} from "@/modules/storefront/appointments/validation";
import { consumeRateLimit } from "@/modules/identity/rate-limit";

export type CreateAppointmentRequestResult = {
  id: string;
  status: "PENDING";
  reusedExisting: boolean;
  customerAckEmailStatus: AppointmentEmailDeliveryStatus;
  businessNotifyEmailStatus: AppointmentEmailDeliveryStatus;
};

function toEmailPayload(
  row: AppointmentRequest,
  preferredDateLabel: string,
): AppointmentEmailPayload {
  return {
    requestId: row.id,
    customerName: row.customerName,
    email: row.email,
    phone: row.phone,
    preferredDateLabel,
    preferredTimeRange: row.preferredTimeRange,
    purpose: row.purpose,
    message: row.message,
  };
}

async function applyRateLimits(
  prisma: PrismaClient,
  input: ParsedAppointmentRequestInput,
): Promise<void> {
  await consumeRateLimit(prisma, {
    bucketKey: `appointment-req:email:${input.email}`,
    limit: APPOINTMENT_EMAIL_RATE_LIMIT,
    windowMs: APPOINTMENT_EMAIL_RATE_WINDOW_MS,
  });

  if (input.clientIp) {
    await consumeRateLimit(prisma, {
      bucketKey: `appointment-req:ip:${input.clientIp}`,
      limit: APPOINTMENT_IP_RATE_LIMIT,
      windowMs: APPOINTMENT_IP_RATE_WINDOW_MS,
    });
  }
}

async function persistEmailDelivery(
  prisma: PrismaClient,
  requestId: string,
  channel: "customer" | "business",
  result: {
    status: AppointmentEmailDeliveryStatus;
    errorCode?: string | null;
  },
): Promise<void> {
  if (channel === "customer") {
    await prisma.appointmentRequest.update({
      where: { id: requestId },
      data: {
        customerAckEmailStatus: result.status,
        customerAckEmailErrorCode: result.errorCode ?? null,
      },
    });
    return;
  }

  await prisma.appointmentRequest.update({
    where: { id: requestId },
    data: {
      businessNotifyEmailStatus: result.status,
      businessNotifyEmailErrorCode: result.errorCode ?? null,
    },
  });
}

/**
 * Creates a PENDING appointment request, then attempts notification emails.
 * SMTP failures never delete or roll back the persisted request.
 */
export async function createAppointmentRequest(
  prisma: PrismaClient,
  rawInput: unknown,
  options?: {
    envSource?: NodeJS.ProcessEnv | Record<string, string | undefined>;
    skipEmails?: boolean;
  },
): Promise<CreateAppointmentRequestResult> {
  const input = parseCreateAppointmentRequestInput(rawInput);

  const existing = await prisma.appointmentRequest.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });

  if (existing) {
    return {
      id: existing.id,
      status: "PENDING",
      reusedExisting: true,
      customerAckEmailStatus: existing.customerAckEmailStatus,
      businessNotifyEmailStatus: existing.businessNotifyEmailStatus,
    };
  }

  await applyRateLimits(prisma, input);

  let created: AppointmentRequest;
  try {
    created = await prisma.$transaction(async (tx) => {
      const row = await tx.appointmentRequest.create({
        data: {
          idempotencyKey: input.idempotencyKey,
          customerName: input.customerName,
          email: input.email,
          phone: input.phone,
          preferredDate: input.preferredDate,
          preferredTimeRange: input.preferredTimeRange,
          purpose: input.purpose,
          message: input.message,
          status: "PENDING",
          customerAckEmailStatus: "PENDING",
          businessNotifyEmailStatus: "PENDING",
        },
      });

      await recordAppointmentAudit(tx, {
        type: "APPOINTMENT_REQUEST_CREATED",
        metadata: {
          appointmentRequestId: row.id,
          purpose: row.purpose,
          status: row.status,
          preferredDate: input.preferredDateLabel,
        },
      });

      return row;
    });
  } catch (error: unknown) {
    // Concurrent double-submit with the same idempotency key.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      const raced = await prisma.appointmentRequest.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (raced) {
        return {
          id: raced.id,
          status: "PENDING",
          reusedExisting: true,
          customerAckEmailStatus: raced.customerAckEmailStatus,
          businessNotifyEmailStatus: raced.businessNotifyEmailStatus,
        };
      }
    }
    throw error;
  }

  if (options?.skipEmails) {
    return {
      id: created.id,
      status: "PENDING",
      reusedExisting: false,
      customerAckEmailStatus: created.customerAckEmailStatus,
      businessNotifyEmailStatus: created.businessNotifyEmailStatus,
    };
  }

  const payload = toEmailPayload(created, input.preferredDateLabel);
  const envSource = options?.envSource ?? process.env;

  const customerResult = await sendCustomerAppointmentAcknowledgement(payload);
  await persistEmailDelivery(prisma, created.id, "customer", {
    status: customerResult.status,
    errorCode:
      customerResult.status === "SENT" ? null : customerResult.errorCode,
  });

  const businessResult = await sendBusinessAppointmentNotification(
    payload,
    envSource,
  );
  await persistEmailDelivery(prisma, created.id, "business", {
    status: businessResult.status,
    errorCode:
      businessResult.status === "SENT" ? null : businessResult.errorCode,
  });

  return {
    id: created.id,
    status: "PENDING",
    reusedExisting: false,
    customerAckEmailStatus: customerResult.status,
    businessNotifyEmailStatus: businessResult.status,
  };
}
