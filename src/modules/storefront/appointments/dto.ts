import type {
  AppointmentEmailDeliveryStatus,
  AppointmentRequest,
  AppointmentRequestStatus,
  AppointmentVisitPurpose,
} from "@/generated/prisma/client";
import {
  APPOINTMENT_PURPOSE_LABELS,
  APPOINTMENT_STATUS_LABELS,
  type AppointmentVisitPurposeCode,
} from "@/modules/storefront/appointments/constants";

export type AppointmentRequestAdminDto = {
  id: string;
  customerName: string;
  email: string;
  phone: string;
  preferredDate: string;
  preferredTimeRange: string;
  purpose: AppointmentVisitPurpose;
  purposeLabel: string;
  message: string | null;
  status: AppointmentRequestStatus;
  statusLabel: string;
  adminNote: string | null;
  reviewedAt: string | null;
  reviewedByUserId: string | null;
  customerAckEmailStatus: AppointmentEmailDeliveryStatus;
  businessNotifyEmailStatus: AppointmentEmailDeliveryStatus;
  statusNotifyEmailStatus: AppointmentEmailDeliveryStatus;
  customerAckEmailErrorCode: string | null;
  businessNotifyEmailErrorCode: string | null;
  statusNotifyEmailErrorCode: string | null;
  createdAt: string;
  updatedAt: string;
};

function formatPreferredDate(value: Date): string {
  const y = value.getUTCFullYear();
  const m = String(value.getUTCMonth() + 1).padStart(2, "0");
  const d = String(value.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function toAppointmentRequestAdminDto(
  row: AppointmentRequest,
): AppointmentRequestAdminDto {
  return {
    id: row.id,
    customerName: row.customerName,
    email: row.email,
    phone: row.phone,
    preferredDate: formatPreferredDate(row.preferredDate),
    preferredTimeRange: row.preferredTimeRange,
    purpose: row.purpose,
    purposeLabel:
      APPOINTMENT_PURPOSE_LABELS[row.purpose as AppointmentVisitPurposeCode] ??
      row.purpose,
    message: row.message,
    status: row.status,
    statusLabel: APPOINTMENT_STATUS_LABELS[row.status],
    adminNote: row.adminNote,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    reviewedByUserId: row.reviewedByUserId,
    customerAckEmailStatus: row.customerAckEmailStatus,
    businessNotifyEmailStatus: row.businessNotifyEmailStatus,
    statusNotifyEmailStatus: row.statusNotifyEmailStatus,
    customerAckEmailErrorCode: row.customerAckEmailErrorCode,
    businessNotifyEmailErrorCode: row.businessNotifyEmailErrorCode,
    statusNotifyEmailErrorCode: row.statusNotifyEmailErrorCode,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
