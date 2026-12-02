import { DatabaseConfigurationError } from "@/lib/db";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { SessionControlError } from "@/modules/identity/session/session-control";
import type { NewsletterSubscriberAdminDto } from "@/modules/storefront/newsletter/dto";
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";

export type NewsletterAdminMutationSuccess = {
  ok: true;
  data: { subscriber: NewsletterSubscriberAdminDto };
};

export type NewsletterAdminMutationFailure = {
  ok: false;
  error: string;
  code:
    "VALIDATION" | "NOT_FOUND" | "UNAUTHORIZED" | "RATE_LIMITED" | "INTERNAL";
};

export type NewsletterAdminMutationResult =
  NewsletterAdminMutationSuccess | NewsletterAdminMutationFailure;

export function newsletterAdminMutationOk(
  subscriber: NewsletterSubscriberAdminDto,
): NewsletterAdminMutationSuccess {
  return { ok: true, data: { subscriber } };
}

export function mapNewsletterAdminMutationError(
  error: unknown,
): NewsletterAdminMutationFailure {
  if (error instanceof NewsletterDomainError) {
    if (error.code === "NOT_FOUND") {
      return { ok: false, error: error.message, code: "NOT_FOUND" };
    }
    if (error.code === "RATE_LIMITED") {
      return { ok: false, error: error.message, code: "RATE_LIMITED" };
    }
    return { ok: false, error: error.message, code: "VALIDATION" };
  }

  if (
    error instanceof AuthorizationError ||
    error instanceof SessionControlError
  ) {
    return {
      ok: false,
      error: "You are not authorized to manage newsletter subscribers.",
      code: "UNAUTHORIZED",
    };
  }

  if (error instanceof AuthRateLimitedError) {
    return {
      ok: false,
      error: "Too many admin actions. Please wait and try again.",
      code: "RATE_LIMITED",
    };
  }

  if (error instanceof DatabaseConfigurationError) {
    return {
      ok: false,
      error: "Unable to update the subscriber right now.",
      code: "INTERNAL",
    };
  }

  return {
    ok: false,
    error: "Unable to update the subscriber right now.",
    code: "INTERNAL",
  };
}
