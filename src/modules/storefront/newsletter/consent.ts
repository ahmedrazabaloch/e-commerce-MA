import {
  PRIVACY_POLICY_PATH,
  PRIVACY_POLICY_VERSION,
} from "@/modules/storefront/privacy/policy-content";

/**
 * Server-authoritative newsletter consent contract.
 * Clients may echo the version for stale-form detection; storage always uses
 * these server constants — never client-invented text or versions.
 */

export const NEWSLETTER_CONSENT_VERSION = "nl-consent-2026-11-07.v1" as const;

export const NEWSLETTER_PRIVACY_POLICY_VERSION = PRIVACY_POLICY_VERSION;

export const NEWSLETTER_PRIVACY_POLICY_HREF = PRIVACY_POLICY_PATH;

/** Exact consent statement shown next to the required checkbox. */
export const NEWSLETTER_CONSENT_TEXT =
  "By subscribing, I agree to receive email updates from Mehmooda Aftab about collections, atelier news, and related brand announcements. I can unsubscribe at any time." as const;

export const NEWSLETTER_CONSENT_METHOD_POPUP = "POPUP" as const;

export type NewsletterConsentEvidence = {
  consentAcceptedAt: Date;
  consentVersion: string;
  consentTextSnapshot: string;
  privacyPolicyVersion: string;
  consentMethod: string;
};

export function buildNewsletterConsentEvidence(params: {
  consentedAt?: Date;
  method: string;
}): NewsletterConsentEvidence {
  return {
    consentAcceptedAt: params.consentedAt ?? new Date(),
    consentVersion: NEWSLETTER_CONSENT_VERSION,
    consentTextSnapshot: NEWSLETTER_CONSENT_TEXT,
    privacyPolicyVersion: NEWSLETTER_PRIVACY_POLICY_VERSION,
    consentMethod: params.method,
  };
}
