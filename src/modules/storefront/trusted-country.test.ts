import { describe, expect, it } from "vitest";
import { resolveTrustedCountryCode } from "@/modules/storefront/trusted-country";

function headerMap(entries: Record<string, string>): Headers {
  return new Headers(entries);
}

describe("resolveTrustedCountryCode", () => {
  it("returns null when detection mode is off or unset", () => {
    expect(
      resolveTrustedCountryCode(headerMap({ "cf-ipcountry": "GB" }), {}),
    ).toBeNull();
    expect(
      resolveTrustedCountryCode(headerMap({ "cf-ipcountry": "GB" }), {
        TRUSTED_PROXY_COUNTRY_MODE: "off",
      }),
    ).toBeNull();
  });

  it("reads Cloudflare country only when mode is cloudflare", () => {
    expect(
      resolveTrustedCountryCode(headerMap({ "cf-ipcountry": "AE" }), {
        TRUSTED_PROXY_COUNTRY_MODE: "cloudflare",
      }),
    ).toBe("AE");
  });

  it("reads Vercel country only when mode is vercel", () => {
    expect(
      resolveTrustedCountryCode(headerMap({ "x-vercel-ip-country": "GB" }), {
        TRUSTED_PROXY_COUNTRY_MODE: "vercel",
      }),
    ).toBe("GB");
  });

  it("ignores unknown or invalid proxy values", () => {
    expect(
      resolveTrustedCountryCode(headerMap({ "cf-ipcountry": "XX" }), {
        TRUSTED_PROXY_COUNTRY_MODE: "cloudflare",
      }),
    ).toBeNull();
    expect(
      resolveTrustedCountryCode(headerMap({ "cf-ipcountry": "Z1" }), {
        TRUSTED_PROXY_COUNTRY_MODE: "cloudflare",
      }),
    ).toBeNull();
  });

  it("does not treat arbitrary client headers as trusted without mode", () => {
    expect(
      resolveTrustedCountryCode(
        headerMap({ "x-country-code": "US", "cf-ipcountry": "US" }),
        {},
      ),
    ).toBeNull();
  });
});
