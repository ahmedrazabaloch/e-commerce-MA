import { describe, expect, it } from "vitest";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";
import { NEWSLETTER_SUCCESS_MESSAGE } from "@/modules/storefront/newsletter/constants";
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";
import {
  mapNewsletterSubscribeError,
  mapNewsletterUnsubscribeError,
  newsletterSubscribeOk,
  newsletterUnsubscribeOk,
} from "@/modules/storefront/newsletter/result";

describe("newsletter result mapping", () => {
  it("returns a uniform public subscribe success without ids or outcomes", () => {
    const ok = newsletterSubscribeOk();
    expect(ok).toEqual({ ok: true, message: NEWSLETTER_SUCCESS_MESSAGE });
    expect(ok).not.toHaveProperty("subscriberId");
    expect(ok).not.toHaveProperty("outcome");
  });

  it("maps validation and rate-limit errors without leaking internals", () => {
    expect(
      mapNewsletterSubscribeError(
        new NewsletterDomainError("VALIDATION", "Enter a valid email address."),
      ),
    ).toMatchObject({
      ok: false,
      code: "VALIDATION",
      error: "Enter a valid email address.",
    });

    expect(
      mapNewsletterSubscribeError(new AuthRateLimitedError("Too many")),
    ).toMatchObject({
      ok: false,
      code: "RATE_LIMITED",
    });
  });

  it("maps unsubscribe outcomes", () => {
    expect(newsletterUnsubscribeOk(false).alreadyUnsubscribed).toBe(false);
    expect(newsletterUnsubscribeOk(true).message).toMatch(/already/i);
    expect(
      mapNewsletterUnsubscribeError(
        new NewsletterDomainError("INVALID_TOKEN", "bad link"),
      ),
    ).toMatchObject({ ok: false, code: "INVALID_TOKEN" });
  });
});
