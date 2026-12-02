import { parseEnv } from "@/lib/env";
import { sanitizeEmailHeaderValue } from "@/modules/storefront/appointments/html";

/**
 * Prefer QUOTE_NOTIFY_EMAIL; otherwise fall back to EMAIL_FROM.
 * Never hardcodes addresses.
 */
export function resolveQuotationBusinessNotifyRecipient(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string | null {
  const env = parseEnv(source);

  const explicit = env.QUOTE_NOTIFY_EMAIL?.trim();
  if (explicit) {
    return sanitizeEmailHeaderValue(explicit);
  }

  const from = env.EMAIL_FROM?.trim();
  if (from) {
    return sanitizeEmailHeaderValue(from);
  }

  return null;
}
