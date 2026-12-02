import { parseEnv } from "@/lib/env";
import { sanitizeEmailHeaderValue } from "@/modules/storefront/appointments/html";

/**
 * Resolves the business inbox for new appointment-request notifications.
 * Prefer APPOINTMENT_NOTIFY_EMAIL; otherwise fall back to EMAIL_FROM.
 * Returns null when neither is configured (emails skipped, request still kept).
 * Never hardcodes addresses — configuration only.
 */
export function resolveAppointmentBusinessNotifyRecipient(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string | null {
  const env = parseEnv(source);

  const explicit = env.APPOINTMENT_NOTIFY_EMAIL?.trim();
  if (explicit) {
    return sanitizeEmailHeaderValue(explicit);
  }

  const from = env.EMAIL_FROM?.trim();
  if (from) {
    return sanitizeEmailHeaderValue(from);
  }

  return null;
}
