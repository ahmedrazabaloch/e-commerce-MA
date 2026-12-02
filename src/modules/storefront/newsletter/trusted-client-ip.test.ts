import { describe, expect, it } from "vitest";
import { resolveNewsletterTrustedClientIp } from "@/modules/storefront/newsletter/trusted-client-ip";

function headerMap(entries: Record<string, string>): Headers {
  return new Headers(entries);
}

describe("resolveNewsletterTrustedClientIp", () => {
  it("does not trust X-Forwarded-For when proxy mode is off", () => {
    const ip = resolveNewsletterTrustedClientIp(
      headerMap({
        "x-forwarded-for": "203.0.113.10",
        "x-real-ip": "198.51.100.1",
      }),
      { TRUSTED_PROXY_COUNTRY_MODE: "off" },
    );
    expect(ip).toBeNull();
  });

  it("trusts Cloudflare connecting IP only in cloudflare mode", () => {
    expect(
      resolveNewsletterTrustedClientIp(
        headerMap({
          "cf-connecting-ip": "203.0.113.50",
          "x-forwarded-for": "198.51.100.1",
        }),
        { TRUSTED_PROXY_COUNTRY_MODE: "cloudflare" },
      ),
    ).toBe("203.0.113.50");

    expect(
      resolveNewsletterTrustedClientIp(
        headerMap({ "x-forwarded-for": "198.51.100.1" }),
        { TRUSTED_PROXY_COUNTRY_MODE: "cloudflare" },
      ),
    ).toBeNull();
  });

  it("trusts Vercel platform IP headers in vercel mode", () => {
    expect(
      resolveNewsletterTrustedClientIp(
        headerMap({ "x-real-ip": "203.0.113.77" }),
        { TRUSTED_PROXY_COUNTRY_MODE: "vercel" },
      ),
    ).toBe("203.0.113.77");

    expect(
      resolveNewsletterTrustedClientIp(
        headerMap({ "x-forwarded-for": "203.0.113.88, 10.0.0.1" }),
        { TRUSTED_PROXY_COUNTRY_MODE: "vercel" },
      ),
    ).toBe("203.0.113.88");
  });
});
