"use server";

import { headers } from "next/headers";
import { getPrismaClient } from "@/lib/db";
import {
  mapNewsletterSubscribeError,
  mapNewsletterUnsubscribeError,
  newsletterSubscribeOk,
  newsletterUnsubscribeOk,
  type NewsletterSubscribeResult,
  type NewsletterUnsubscribeResult,
} from "@/modules/storefront/newsletter/result";
import {
  confirmNewsletterUnsubscribe,
  subscribeNewsletter,
} from "@/modules/storefront/newsletter/service";
import {
  NEWSLETTER_CONSENT_METHOD_POPUP,
  NEWSLETTER_CONSENT_VERSION,
} from "@/modules/storefront/newsletter/consent";
import { NEWSLETTER_SOURCE_POPUP } from "@/modules/storefront/newsletter/constants";
import { resolveNewsletterTrustedClientIp } from "@/modules/storefront/newsletter/trusted-client-ip";

function readFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/**
 * Public storefront Server Action — persists ACTIVE newsletter subscribers.
 * Consent acceptance is required; consent version/text are server-authoritative.
 */
export async function submitNewsletterSubscribeAction(
  formData: FormData,
): Promise<NewsletterSubscribeResult> {
  try {
    const headerList = await headers();
    const prisma = getPrismaClient();

    const result = await subscribeNewsletter(prisma, {
      email: readFormString(formData, "email"),
      source: readFormString(formData, "source") || NEWSLETTER_SOURCE_POPUP,
      clientIp: resolveNewsletterTrustedClientIp(headerList),
      consentAccepted: readFormString(formData, "consentAccepted"),
      // Echo only — rejected when mismatched; storage uses server constants.
      consentVersion:
        readFormString(formData, "consentVersion") ||
        NEWSLETTER_CONSENT_VERSION,
      consentMethod:
        readFormString(formData, "consentMethod") ||
        NEWSLETTER_CONSENT_METHOD_POPUP,
    });

    // Uniform public success — ignore internal outcome / id for clients.
    void result;
    return newsletterSubscribeOk();
  } catch (error: unknown) {
    return mapNewsletterSubscribeError(error);
  }
}

/**
 * Public unsubscribe confirmation — requires explicit form submit (not GET).
 */
export async function confirmNewsletterUnsubscribeAction(
  formData: FormData,
): Promise<NewsletterUnsubscribeResult> {
  try {
    const prisma = getPrismaClient();
    const result = await confirmNewsletterUnsubscribe(prisma, {
      token: readFormString(formData, "token"),
    });
    return newsletterUnsubscribeOk(result.alreadyUnsubscribed);
  } catch (error: unknown) {
    return mapNewsletterUnsubscribeError(error);
  }
}
