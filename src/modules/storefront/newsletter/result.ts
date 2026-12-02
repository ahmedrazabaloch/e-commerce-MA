import { DatabaseConfigurationError } from "@/lib/db";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import {
  NEWSLETTER_SUCCESS_MESSAGE,
  NEWSLETTER_UNSUBSCRIBE_ALREADY_MESSAGE,
  NEWSLETTER_UNSUBSCRIBE_SUCCESS_MESSAGE,
} from "@/modules/storefront/newsletter/constants";
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";

/** Public client success — uniform message only (no id or lifecycle outcome fields). */
export type NewsletterSubscribeSuccess = {
  ok: true;
  message: string;
};

export type NewsletterSubscribeFailure = {
  ok: false;
  error: string;
  code: "VALIDATION" | "RATE_LIMITED" | "INTERNAL";
};

export type NewsletterSubscribeResult =
  NewsletterSubscribeSuccess | NewsletterSubscribeFailure;

export function newsletterSubscribeOk(): NewsletterSubscribeSuccess {
  return {
    ok: true,
    message: NEWSLETTER_SUCCESS_MESSAGE,
  };
}

export function mapNewsletterSubscribeError(
  error: unknown,
): NewsletterSubscribeFailure {
  if (error instanceof NewsletterDomainError) {
    return {
      ok: false,
      error: error.message,
      code: error.code === "RATE_LIMITED" ? "RATE_LIMITED" : "VALIDATION",
    };
  }

  if (error instanceof AuthRateLimitedError) {
    return {
      ok: false,
      error: "Too many subscription attempts. Please wait and try again later.",
      code: "RATE_LIMITED",
    };
  }

  if (error instanceof DatabaseConfigurationError) {
    return {
      ok: false,
      error: "Unable to complete your subscription right now.",
      code: "INTERNAL",
    };
  }

  return {
    ok: false,
    error: "Unable to complete your subscription right now.",
    code: "INTERNAL",
  };
}

export type NewsletterUnsubscribeSuccess = {
  ok: true;
  message: string;
  alreadyUnsubscribed: boolean;
};

export type NewsletterUnsubscribeFailure = {
  ok: false;
  error: string;
  code: "INVALID_TOKEN" | "VALIDATION" | "INTERNAL";
};

export type NewsletterUnsubscribeResult =
  NewsletterUnsubscribeSuccess | NewsletterUnsubscribeFailure;

export function newsletterUnsubscribeOk(
  alreadyUnsubscribed: boolean,
): NewsletterUnsubscribeSuccess {
  return {
    ok: true,
    message: alreadyUnsubscribed
      ? NEWSLETTER_UNSUBSCRIBE_ALREADY_MESSAGE
      : NEWSLETTER_UNSUBSCRIBE_SUCCESS_MESSAGE,
    alreadyUnsubscribed,
  };
}

export function mapNewsletterUnsubscribeError(
  error: unknown,
): NewsletterUnsubscribeFailure {
  if (error instanceof NewsletterDomainError) {
    return {
      ok: false,
      error: error.message,
      code: error.code === "INVALID_TOKEN" ? "INVALID_TOKEN" : "VALIDATION",
    };
  }

  if (error instanceof DatabaseConfigurationError) {
    return {
      ok: false,
      error: "Unable to process unsubscribe right now.",
      code: "INTERNAL",
    };
  }

  return {
    ok: false,
    error: "Unable to process unsubscribe right now.",
    code: "INTERNAL",
  };
}
