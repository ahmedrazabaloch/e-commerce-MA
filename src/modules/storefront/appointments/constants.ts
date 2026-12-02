/** Public appointment-request submission limits (Phase 6A). */

export const APPOINTMENT_CUSTOMER_NAME_MAX = 120;
export const APPOINTMENT_EMAIL_MAX = 254;
export const APPOINTMENT_PHONE_MAX = 40;
export const APPOINTMENT_TIME_RANGE_MAX = 80;
export const APPOINTMENT_MESSAGE_MAX = 2_000;
export const APPOINTMENT_ADMIN_NOTE_MAX = 2_000;
export const APPOINTMENT_IDEMPOTENCY_KEY_MAX = 64;

export const APPOINTMENT_ADMIN_MUTATION_RATE_LIMIT = 60;
export const APPOINTMENT_ADMIN_MUTATION_RATE_WINDOW_MS = 60_000;

export const APPOINTMENT_REQUEST_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "REJECTED",
  "CANCELLED",
] as const;

export type AppointmentRequestStatusCode =
  (typeof APPOINTMENT_REQUEST_STATUSES)[number];

export const APPOINTMENT_STATUS_LABELS: Record<
  AppointmentRequestStatusCode,
  string
> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

/** Per normalized email address within a sliding fixed window. */
export const APPOINTMENT_EMAIL_RATE_LIMIT = 5;
export const APPOINTMENT_EMAIL_RATE_WINDOW_MS = 60 * 60 * 1000;

/** Per client IP (when available) within a sliding fixed window. */
export const APPOINTMENT_IP_RATE_LIMIT = 15;
export const APPOINTMENT_IP_RATE_WINDOW_MS = 60 * 60 * 1000;

export const APPOINTMENT_SUCCESS_MESSAGE =
  "Your appointment request has been received. Our client care team will contact you to confirm your appointment.";

export const APPOINTMENT_VISIT_PURPOSES = [
  "BRIDAL",
  "FITTING",
  "CUSTOM",
  "GENERAL",
] as const;

export type AppointmentVisitPurposeCode =
  (typeof APPOINTMENT_VISIT_PURPOSES)[number];

export const APPOINTMENT_PURPOSE_LABELS: Record<
  AppointmentVisitPurposeCode,
  string
> = {
  BRIDAL: "Bridal consultation",
  FITTING: "Fitting",
  CUSTOM: "Custom order",
  GENERAL: "General visit",
};
