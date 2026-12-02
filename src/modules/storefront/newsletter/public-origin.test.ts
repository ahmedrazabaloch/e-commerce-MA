import { describe, expect, it } from "vitest";
import {
  buildNewsletterUnsubscribeUrl,
  resolveNewsletterPublicOrigin,
} from "@/modules/storefront/newsletter/public-origin";
import { SITE_ORIGIN } from "@/modules/storefront/seo/site";

describe("newsletter public origin", () => {
  it("prefers AUTH_URL when set and falls back to SITE_ORIGIN", () => {
    expect(
      resolveNewsletterPublicOrigin({ AUTH_URL: "https://staging.example/" }),
    ).toBe("https://staging.example");
    expect(resolveNewsletterPublicOrigin({})).toBe(SITE_ORIGIN);
  });

  it("builds token-only unsubscribe URLs", () => {
    const url = buildNewsletterUnsubscribeUrl("abc_token_value_1234567890", {
      AUTH_URL: "https://mehmoodaaftab.com",
    });
    expect(url).toBe(
      "https://mehmoodaaftab.com/newsletter/unsubscribe?token=abc_token_value_1234567890",
    );
    expect(url).not.toContain("@");
    expect(url).not.toMatch(/subscriberId|email=/i);
  });
});
