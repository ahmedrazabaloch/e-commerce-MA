import { describe, expect, it } from "vitest";
import { NEWSLETTER_CONSENT_VERSION } from "@/modules/storefront/newsletter/consent";
import { NewsletterDomainError } from "@/modules/storefront/newsletter/errors";
import {
  parseSubscribeNewsletterInput,
  parseUnsubscribeTokenInput,
} from "@/modules/storefront/newsletter/validation";

describe("newsletter validation", () => {
  it("normalizes email to lowercase and trims when consent is accepted", () => {
    const parsed = parseSubscribeNewsletterInput({
      email: "  Ada@Example.COM ",
      source: "POPUP",
      consentAccepted: true,
      consentVersion: NEWSLETTER_CONSENT_VERSION,
    });
    expect(parsed.email).toBe("ada@example.com");
    expect(parsed.source).toBe("POPUP");
    expect(parsed.consentAccepted).toBe(true);
  });

  it("defaults source to POPUP when omitted", () => {
    const parsed = parseSubscribeNewsletterInput({
      email: "guest@example.com",
      consentAccepted: "true",
    });
    expect(parsed.source).toBe("POPUP");
  });

  it("rejects missing consent acceptance", () => {
    expect(() =>
      parseSubscribeNewsletterInput({ email: "guest@example.com" }),
    ).toThrow(/agree to receive email updates/i);
  });

  it("rejects mismatched client consent version", () => {
    expect(() =>
      parseSubscribeNewsletterInput({
        email: "guest@example.com",
        consentAccepted: true,
        consentVersion: "stale-version",
      }),
    ).toThrow(/out of date/i);
  });

  it("rejects invalid emails", () => {
    expect(() =>
      parseSubscribeNewsletterInput({
        email: "not-an-email",
        consentAccepted: true,
      }),
    ).toThrow(NewsletterDomainError);
  });

  it("sanitizes client IP when present", () => {
    const parsed = parseSubscribeNewsletterInput({
      email: "guest@example.com",
      clientIp: " 203.0.113.10, evil ",
      consentAccepted: true,
    });
    expect(parsed.clientIp).toBe("203.0.113.10");
  });

  it("accepts base64url unsubscribe tokens", () => {
    const parsed = parseUnsubscribeTokenInput({
      token: "abcdefghijklmnop_QRSTUV-wxyz0123",
    });
    expect(parsed.token).toContain("abc");
  });

  it("rejects short or malformed tokens", () => {
    expect(() => parseUnsubscribeTokenInput({ token: "short" })).toThrow(
      NewsletterDomainError,
    );
    expect(() =>
      parseUnsubscribeTokenInput({ token: "has spaces and!!" }),
    ).toThrow(NewsletterDomainError);
  });
});
