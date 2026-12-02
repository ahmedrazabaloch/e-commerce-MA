import { z } from "zod";
import { sanitizeEmailHeaderValue } from "@/modules/storefront/appointments/html";
import {
  NEWSLETTER_CONSENT_METHOD_POPUP,
  NEWSLETTER_CONSENT_VERSION,
} from "@/modules/storefront/newsletter/consent";
import {
  NEWSLETTER_EMAIL_MAX,
  NEWSLETTER_SOURCE_MAX,
  NEWSLETTER_SOURCE_POPUP,
} from "@/modules/storefront/newsletter/constants";
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";

const clientIpSchema = z
  .string()
  .trim()
  .max(64)
  .optional()
  .nullable()
  .transform((value) => {
    if (!value || value.length === 0) {
      return null;
    }
    const first = value.split(",")[0]?.trim() ?? "";
    return first.replace(/[^\w.:-]/g, "").slice(0, 64) || null;
  });

function parseConsentAccepted(value: unknown): boolean {
  if (value === true || value === "true" || value === "on" || value === "1") {
    return true;
  }
  if (value === false || value === "false" || value === "0" || value == null) {
    return false;
  }
  if (typeof value === "string" && value.trim() === "") {
    return false;
  }
  return false;
}

export const subscribeNewsletterInputSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(3)
      .max(NEWSLETTER_EMAIL_MAX)
      .email("Enter a valid email address.")
      .transform((value) => sanitizeEmailHeaderValue(value.toLowerCase()))
      .refine((value) => value.includes("@"), "Enter a valid email address."),
    source: z
      .string()
      .trim()
      .max(NEWSLETTER_SOURCE_MAX)
      .optional()
      .nullable()
      .transform((value) => {
        if (!value || value.length === 0) {
          return NEWSLETTER_SOURCE_POPUP;
        }
        return sanitizeEmailHeaderValue(value).slice(0, NEWSLETTER_SOURCE_MAX);
      }),
    clientIp: clientIpSchema,
    /**
     * Required explicit consent. Parsed from checkbox / form values.
     * Server rejects unless true — never inferred from presence of email alone.
     */
    consentAccepted: z
      .unknown()
      .optional()
      .transform((value) => parseConsentAccepted(value)),
    /**
     * Optional client echo of the consent version. When present, must match the
     * server contract (stale popup / cached form protection). Storage always
     * uses the server version.
     */
    consentVersion: z
      .string()
      .trim()
      .max(64)
      .optional()
      .nullable()
      .transform((value) => {
        if (!value || value.length === 0) {
          return null;
        }
        return value.slice(0, 64);
      }),
    consentMethod: z
      .string()
      .trim()
      .max(40)
      .optional()
      .nullable()
      .transform((value) => {
        if (!value || value.length === 0) {
          return NEWSLETTER_CONSENT_METHOD_POPUP;
        }
        return sanitizeEmailHeaderValue(value).slice(0, 40);
      }),
  })
  .superRefine((data, ctx) => {
    if (!data.consentAccepted) {
      ctx.addIssue({
        code: "custom",
        path: ["consentAccepted"],
        message:
          "Please confirm you agree to receive email updates before subscribing.",
      });
    }
    if (
      data.consentVersion !== null &&
      data.consentVersion !== NEWSLETTER_CONSENT_VERSION
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["consentVersion"],
        message:
          "This signup form is out of date. Refresh the page and try again.",
      });
    }
  });

export type SubscribeNewsletterInput = z.infer<
  typeof subscribeNewsletterInputSchema
>;

export function parseSubscribeNewsletterInput(
  input: unknown,
): SubscribeNewsletterInput {
  const result = subscribeNewsletterInputSchema.safeParse(input);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new NewsletterDomainError(
      "VALIDATION",
      first?.message ?? "Invalid newsletter subscription.",
    );
  }
  return result.data;
}

export const unsubscribeTokenInputSchema = z.object({
  token: z
    .string()
    .trim()
    .min(16)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid unsubscribe link."),
});

export type UnsubscribeTokenInput = z.infer<typeof unsubscribeTokenInputSchema>;

export function parseUnsubscribeTokenInput(
  input: unknown,
): UnsubscribeTokenInput {
  const result = unsubscribeTokenInputSchema.safeParse(input);
  if (!result.success) {
    throw new NewsletterDomainError(
      "INVALID_TOKEN",
      "This unsubscribe link is invalid or incomplete.",
    );
  }
  return result.data;
}
