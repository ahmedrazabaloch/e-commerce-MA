import { describe, expect, it } from "vitest";
import {
  burnNewsletterUnsubscribeTokenHash,
  generateNewsletterUnsubscribeToken,
  hashNewsletterUnsubscribeToken,
  newsletterUnsubscribeTokensMatch,
} from "@/modules/storefront/newsletter/tokens";

describe("newsletter unsubscribe tokens", () => {
  it("generates unguessable tokens and stores only hashes", () => {
    const raw = generateNewsletterUnsubscribeToken();
    expect(raw.length).toBeGreaterThanOrEqual(32);
    const hash = hashNewsletterUnsubscribeToken(raw);
    expect(hash).toHaveLength(64);
    expect(hash).not.toBe(raw);
    expect(newsletterUnsubscribeTokensMatch(raw, hash)).toBe(true);
    expect(newsletterUnsubscribeTokensMatch(`${raw}x`, hash)).toBe(false);
  });

  it("burn hash does not match any previously issued raw token", () => {
    const raw = generateNewsletterUnsubscribeToken();
    const issuedHash = hashNewsletterUnsubscribeToken(raw);
    const burned = burnNewsletterUnsubscribeTokenHash();
    expect(burned).not.toBe(issuedHash);
    expect(newsletterUnsubscribeTokensMatch(raw, burned)).toBe(false);
  });
});
