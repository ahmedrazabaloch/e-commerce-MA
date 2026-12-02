import { describe, expect, it } from "vitest";
import {
  ACCOUNT_NOT_LINKED_MESSAGE,
  ACCESS_DENIED_MESSAGE,
  AUTH_UNAVAILABLE_MESSAGE,
  CREDENTIALS_FAILED_MESSAGE,
  GOOGLE_SIGNIN_FAILED_MESSAGE,
  MAGIC_LINK_FAILED_MESSAGE,
  MAGIC_LINK_INVALID_MESSAGE,
  mapAuthErrorForUi,
  redactAuthLogMessage,
} from "@/modules/identity/auth-error-messages";

const allAvailable = {
  authSecretConfigured: true,
  googleConfigured: true,
  magicLinkConfigured: true,
};

describe("mapAuthErrorForUi", () => {
  it("maps Configuration to Google copy when Google is configured", () => {
    expect(mapAuthErrorForUi("Configuration", allAvailable)).toEqual({
      kind: "google",
      message: GOOGLE_SIGNIN_FAILED_MESSAGE,
    });
  });

  it("maps Configuration to unavailable copy when AUTH_SECRET is missing", () => {
    expect(
      mapAuthErrorForUi("Configuration", {
        authSecretConfigured: false,
        googleConfigured: false,
        magicLinkConfigured: false,
      }),
    ).toEqual({
      kind: "configuration",
      message: AUTH_UNAVAILABLE_MESSAGE,
    });
  });

  it("maps OAuth callback failures to the Google user message", () => {
    for (const code of [
      "OAuthCallback",
      "OAuthCallbackError",
      "Callback",
      "CallbackRouteError",
    ]) {
      expect(mapAuthErrorForUi(code, allAvailable)?.message).toBe(
        GOOGLE_SIGNIN_FAILED_MESSAGE,
      );
    }
  });

  it("maps AccessDenied, Verification, linked account and credentials", () => {
    expect(mapAuthErrorForUi("AccessDenied", allAvailable)?.message).toBe(
      ACCESS_DENIED_MESSAGE,
    );
    expect(mapAuthErrorForUi("Verification", allAvailable)?.message).toBe(
      MAGIC_LINK_INVALID_MESSAGE,
    );
    expect(
      mapAuthErrorForUi("OAuthAccountNotLinked", allAvailable)?.message,
    ).toBe(ACCOUNT_NOT_LINKED_MESSAGE);
    expect(mapAuthErrorForUi("CredentialsSignin", allAvailable)?.message).toBe(
      CREDENTIALS_FAILED_MESSAGE,
    );
    expect(mapAuthErrorForUi("EmailSignin", allAvailable)?.message).toBe(
      MAGIC_LINK_FAILED_MESSAGE,
    );
  });

  it("never returns raw exception text for unknown codes", () => {
    const mapped = mapAuthErrorForUi(
      "invalid_client client_secret=abc",
      allAvailable,
    );
    expect(mapped?.message).not.toMatch(/invalid_client|client_secret|abc/i);
  });
});

describe("redactAuthLogMessage", () => {
  it("redacts secrets and OAuth codes from diagnostic strings", () => {
    const redacted = redactAuthLogMessage(
      'CallbackRouteError client_secret=super-secret&code=authcode123 AUTH_GOOGLE_SECRET: "gsec"',
    );
    expect(redacted).not.toContain("super-secret");
    expect(redacted).not.toContain("authcode123");
    expect(redacted).not.toContain("gsec");
    expect(redacted).toMatch(/REDACTED/);
  });
});
