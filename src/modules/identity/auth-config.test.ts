import { describe, expect, it } from "vitest";
import {
  AuthConfigurationError,
  getAuthProviderAvailability,
  getGoogleAuthCredentials,
  getMagicLinkProviderConfig,
  isGoogleAuthConfigured,
  isMagicLinkConfigured,
  magicLinkUnavailableMessage,
  requireAuthSecret,
} from "@/modules/identity/auth-config";

describe("auth configuration helpers", () => {
  it("requires AUTH_SECRET with a clear configuration error", () => {
    expect(() => requireAuthSecret({})).toThrow(AuthConfigurationError);
    expect(() => requireAuthSecret({})).toThrow(/AUTH_SECRET is required/);
    expect(() =>
      requireAuthSecret({ STAFF_MFA_ENCRYPTION_KEY: "not-a-substitute" }),
    ).toThrow(AuthConfigurationError);
    expect(requireAuthSecret({ AUTH_SECRET: "dedicated-auth-secret" })).toBe(
      "dedicated-auth-secret",
    );
  });

  it("reports Google availability only when both credentials exist", () => {
    expect(isGoogleAuthConfigured({})).toBe(false);
    expect(isGoogleAuthConfigured({ AUTH_GOOGLE_ID: "id-only" })).toBe(false);
    expect(
      getGoogleAuthCredentials({
        AUTH_GOOGLE_ID: "client-id",
        AUTH_GOOGLE_SECRET: "client-secret",
      }),
    ).toEqual({
      clientId: "client-id",
      clientSecret: "client-secret",
    });
  });

  it("reports Magic Link availability only with full SMTP + AUTH_SECRET", () => {
    expect(isMagicLinkConfigured({})).toBe(false);
    expect(
      isMagicLinkConfigured({
        AUTH_SECRET: "secret",
        SMTP_HOST: "smtp.example.com",
      }),
    ).toBe(false);
    expect(
      getMagicLinkProviderConfig({
        AUTH_SECRET: "secret",
        SMTP_HOST: "smtp.example.com",
        SMTP_PORT: "465",
        SMTP_USER: "user",
        SMTP_PASSWORD: "pass",
        EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
      }),
    ).toMatchObject({
      host: "smtp.example.com",
      port: 465,
      user: "user",
      from: "Mehmooda Aftab <noreply@example.com>",
      authSecret: "secret",
    });
    expect(magicLinkUnavailableMessage({})).toMatch(/Magic Link/i);
    expect(magicLinkUnavailableMessage({})).not.toMatch(/SMTP_|AUTH_SECRET/);
  });

  it("aggregates provider availability without inventing credentials", () => {
    expect(getAuthProviderAvailability({})).toEqual({
      authSecretConfigured: false,
      googleConfigured: false,
      magicLinkConfigured: false,
    });
  });
});
