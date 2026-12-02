import { z } from "zod";
import {
  APPOINTMENT_CUSTOMER_NAME_MAX,
  APPOINTMENT_EMAIL_MAX,
  APPOINTMENT_IDEMPOTENCY_KEY_MAX,
  APPOINTMENT_MESSAGE_MAX,
  APPOINTMENT_PHONE_MAX,
  APPOINTMENT_TIME_RANGE_MAX,
  APPOINTMENT_VISIT_PURPOSES,
} from "@/modules/storefront/appointments/constants";
import { AppointmentDomainError } from "@/modules/storefront/appointments/errors";
import { sanitizeEmailHeaderValue } from "@/modules/storefront/appointments/html";

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]+$/;

/**
 * Parses YYYY-MM-DD into a UTC calendar date (midnight UTC).
 * Rejects impossible calendar dates (e.g. 2026-02-31).
 */
export function parsePreferredDateOnly(value: string): Date {
  if (!DATE_ONLY.test(value)) {
    throw new AppointmentDomainError(
      "VALIDATION",
      "Preferred date must be a valid calendar day.",
    );
  }

  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const utc = new Date(Date.UTC(year, month - 1, day));

  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    throw new AppointmentDomainError(
      "VALIDATION",
      "Preferred date must be a valid calendar day.",
    );
  }

  return utc;
}

/** Earliest acceptable preferred date: today in UTC (calendar day). */
export function assertPreferredDateNotInPast(preferredDate: Date): void {
  const now = new Date();
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  if (preferredDate.getTime() < todayUtc) {
    throw new AppointmentDomainError(
      "VALIDATION",
      "Preferred date cannot be in the past.",
    );
  }
}

const trimmed = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .transform((value) => sanitizeEmailHeaderValue(value))
    .refine((value) => value.length >= 1, "Required.");

export const createAppointmentRequestInputSchema = z.object({
  idempotencyKey: z
    .string()
    .trim()
    .min(8)
    .max(APPOINTMENT_IDEMPOTENCY_KEY_MAX)
    .regex(IDEMPOTENCY_KEY, "Invalid submission key."),
  customerName: trimmed(APPOINTMENT_CUSTOMER_NAME_MAX),
  email: z
    .string()
    .trim()
    .min(3)
    .max(APPOINTMENT_EMAIL_MAX)
    .email("Enter a valid email address.")
    .transform((value) => sanitizeEmailHeaderValue(value.toLowerCase()))
    .refine((value) => value.includes("@"), "Enter a valid email address."),
  phone: trimmed(APPOINTMENT_PHONE_MAX),
  preferredDate: z
    .string()
    .trim()
    .regex(DATE_ONLY, "Preferred date must be a valid calendar day."),
  preferredTimeRange: trimmed(APPOINTMENT_TIME_RANGE_MAX),
  purpose: z.enum(APPOINTMENT_VISIT_PURPOSES),
  message: z
    .string()
    .trim()
    .max(APPOINTMENT_MESSAGE_MAX)
    .optional()
    .nullable()
    .transform((value) => {
      if (value === undefined || value === null || value.length === 0) {
        return null;
      }
      return sanitizeEmailHeaderValue(value);
    }),
  clientIp: z
    .string()
    .trim()
    .max(64)
    .optional()
    .nullable()
    .transform((value) => {
      if (!value || value.length === 0) {
        return null;
      }
      return value.replace(/[^\w.:-]/g, "").slice(0, 64) || null;
    }),
});

export type CreateAppointmentRequestInput = z.infer<
  typeof createAppointmentRequestInputSchema
>;

export type ParsedAppointmentRequestInput = Omit<
  CreateAppointmentRequestInput,
  "preferredDate"
> & {
  preferredDate: Date;
  preferredDateLabel: string;
};

export function parseCreateAppointmentRequestInput(
  input: unknown,
): ParsedAppointmentRequestInput {
  const result = createAppointmentRequestInputSchema.safeParse(input);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new AppointmentDomainError(
      "VALIDATION",
      first?.message ?? "Invalid appointment request.",
    );
  }

  const preferredDate = parsePreferredDateOnly(result.data.preferredDate);
  assertPreferredDateNotInPast(preferredDate);

  return {
    ...result.data,
    preferredDate,
    preferredDateLabel: result.data.preferredDate,
  };
}
