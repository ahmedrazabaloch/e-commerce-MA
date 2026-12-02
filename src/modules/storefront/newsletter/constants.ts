/** Public newsletter subscription limits and copy keys (Phase C). */

import {
  NEWSLETTER_CONSENT_TEXT,
  NEWSLETTER_PRIVACY_POLICY_HREF,
} from "@/modules/storefront/newsletter/consent";

export const NEWSLETTER_EMAIL_MAX = 254;
export const NEWSLETTER_SOURCE_MAX = 40;
export const NEWSLETTER_IDEMPOTENCY_KEY_MAX = 64;

export const NEWSLETTER_EMAIL_RATE_LIMIT = 5;
export const NEWSLETTER_EMAIL_RATE_WINDOW_MS = 60 * 60 * 1000;

export const NEWSLETTER_IP_RATE_LIMIT = 20;
export const NEWSLETTER_IP_RATE_WINDOW_MS = 60 * 60 * 1000;

export const NEWSLETTER_ADMIN_MUTATION_RATE_LIMIT = 60;
export const NEWSLETTER_ADMIN_MUTATION_RATE_WINDOW_MS = 60_000;

export const NEWSLETTER_SUBSCRIPTION_STATUSES = [
  "ACTIVE",
  "UNSUBSCRIBED",
] as const;

export type NewsletterSubscriptionStatusCode =
  (typeof NEWSLETTER_SUBSCRIPTION_STATUSES)[number];

export const NEWSLETTER_STATUS_LABELS: Record<
  NewsletterSubscriptionStatusCode,
  string
> = {
  ACTIVE: "Active",
  UNSUBSCRIBED: "Unsubscribed",
};

export const NEWSLETTER_SOURCE_POPUP = "POPUP" as const;

/** Uniform public success copy (no enumeration of create / duplicate / reactivate). */
export const NEWSLETTER_SUCCESS_MESSAGE =
  "You are subscribed to Mehmooda Aftab updates.";

export const NEWSLETTER_UNSUBSCRIBE_SUCCESS_MESSAGE =
  "You have been unsubscribed from Mehmooda Aftab email updates.";

export const NEWSLETTER_UNSUBSCRIBE_ALREADY_MESSAGE =
  "This email is already unsubscribed from Mehmooda Aftab updates.";

export const NEWSLETTER_INVALID_UNSUBSCRIBE_TOKEN_MESSAGE =
  "This unsubscribe link is invalid or is no longer valid.";

/** Popup delay before first eligible display (storefront). */
export const NEWSLETTER_POPUP_DELAY_MS = 10_000;

/** Suppress popup after dismiss for this many milliseconds. */
export const NEWSLETTER_POPUP_DISMISS_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const NEWSLETTER_LOCAL_STORAGE_DISMISSED_AT_KEY =
  "ma.newsletter.dismissedAt" as const;
export const NEWSLETTER_LOCAL_STORAGE_SUBSCRIBED_KEY =
  "ma.newsletter.subscribed" as const;

/**
 * Public popup activation gate.
 * Consent copy and Privacy Policy href are prepared; public display stays off
 * until explicit product/legal review flips `enabled` to true.
 */
export const NEWSLETTER_POPUP_ACTIVATION: {
  /** Flip to true only after Privacy Policy + consent integration are approved. */
  enabled: boolean;
  /**
   * Consent statement shown with the required unchecked checkbox.
   * Must be non-null and non-empty before public activation.
   */
  privacyConsentCopy: string | null;
  /**
   * Privacy Policy href (absolute path or URL).
   * Must be non-null and non-empty before public activation.
   */
  privacyPolicyHref: string | null;
} = {
  enabled: false,
  privacyConsentCopy: NEWSLETTER_CONSENT_TEXT,
  privacyPolicyHref: NEWSLETTER_PRIVACY_POLICY_HREF,
};

export function isNewsletterPopupPubliclyEnabled(): boolean {
  const consent = NEWSLETTER_POPUP_ACTIVATION.privacyConsentCopy?.trim() ?? "";
  const policy = NEWSLETTER_POPUP_ACTIVATION.privacyPolicyHref?.trim() ?? "";
  return (
    NEWSLETTER_POPUP_ACTIVATION.enabled === true &&
    consent.length > 0 &&
    policy.length > 0
  );
}
