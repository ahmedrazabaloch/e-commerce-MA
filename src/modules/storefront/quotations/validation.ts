import { z } from "zod";
import {
  QUOTATION_CUSTOMER_NAME_MAX,
  QUOTATION_EMAIL_MAX,
  QUOTATION_IDEMPOTENCY_KEY_MAX,
  QUOTATION_MESSAGE_MAX,
  QUOTATION_PHONE_MAX,
  QUOTATION_SIZE_MAX,
} from "@/modules/storefront/quotations/constants";
import { QuotationDomainError } from "@/modules/storefront/quotations/errors";
import { sanitizeEmailHeaderValue } from "@/modules/storefront/appointments/html";

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]+$/;

const trimmed = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    .transform((value) => sanitizeEmailHeaderValue(value))
    .refine((value) => value.length >= 1, "Required.");

export const createQuotationInquiryInputSchema = z.object({
  idempotencyKey: z
    .string()
    .trim()
    .min(8)
    .max(QUOTATION_IDEMPOTENCY_KEY_MAX)
    .regex(IDEMPOTENCY_KEY, "Invalid submission key."),
  productSlug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .transform((value) => value.toLowerCase()),
  selectedSize: z
    .string()
    .trim()
    .max(QUOTATION_SIZE_MAX)
    .optional()
    .nullable()
    .transform((value) => {
      if (value === undefined || value === null || value.length === 0) {
        return null;
      }
      return sanitizeEmailHeaderValue(value);
    }),
  customerName: trimmed(QUOTATION_CUSTOMER_NAME_MAX),
  email: z
    .string()
    .trim()
    .min(3)
    .max(QUOTATION_EMAIL_MAX)
    .email("Enter a valid email address.")
    .transform((value) => sanitizeEmailHeaderValue(value.toLowerCase())),
  phone: trimmed(QUOTATION_PHONE_MAX),
  message: z
    .string()
    .trim()
    .max(QUOTATION_MESSAGE_MAX)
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

export type CreateQuotationInquiryInput = z.infer<
  typeof createQuotationInquiryInputSchema
>;

export function parseCreateQuotationInquiryInput(
  input: unknown,
): CreateQuotationInquiryInput {
  const result = createQuotationInquiryInputSchema.safeParse(input);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new QuotationDomainError(
      "VALIDATION",
      first?.message ?? "Invalid quotation request.",
    );
  }
  return result.data;
}
