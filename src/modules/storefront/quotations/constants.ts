export const QUOTATION_CUSTOMER_NAME_MAX = 120;
export const QUOTATION_EMAIL_MAX = 254;
export const QUOTATION_PHONE_MAX = 40;
export const QUOTATION_MESSAGE_MAX = 2_000;
export const QUOTATION_ADMIN_RESPONSE_MAX = 4_000;
export const QUOTATION_ADMIN_NOTE_MAX = 2_000;
export const QUOTATION_IDEMPOTENCY_KEY_MAX = 64;
export const QUOTATION_SIZE_MAX = 32;

export const QUOTATION_EMAIL_RATE_LIMIT = 5;
export const QUOTATION_EMAIL_RATE_WINDOW_MS = 60 * 60 * 1000;
export const QUOTATION_IP_RATE_LIMIT = 15;
export const QUOTATION_IP_RATE_WINDOW_MS = 60 * 60 * 1000;

export const QUOTATION_ADMIN_MUTATION_RATE_LIMIT = 60;
export const QUOTATION_ADMIN_MUTATION_RATE_WINDOW_MS = 60_000;

export const QUOTATION_SUCCESS_MESSAGE =
  "Your quotation request has been received. Our client care team will review your inquiry and respond — this is not a confirmed purchase or accepted price.";

export const QUOTATION_INQUIRY_STATUSES = [
  "PENDING",
  "RESPONDED",
  "ACCEPTED",
  "REJECTED",
] as const;

export type QuotationInquiryStatusCode =
  (typeof QUOTATION_INQUIRY_STATUSES)[number];

export const QUOTATION_STATUS_LABELS: Record<
  QuotationInquiryStatusCode,
  string
> = {
  PENDING: "Pending",
  RESPONDED: "Responded",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
};
