import { describe, expect, it } from "vitest";
import { authErrorNeedsRecoveryActions } from "@/modules/identity/auth-ui-feedback";

describe("authErrorNeedsRecoveryActions", () => {
  it("flags Google and related recoverable auth errors", () => {
    expect(authErrorNeedsRecoveryActions("google")).toBe(true);
    expect(authErrorNeedsRecoveryActions("configuration")).toBe(true);
    expect(authErrorNeedsRecoveryActions("access_denied")).toBe(true);
    expect(authErrorNeedsRecoveryActions("account_linked")).toBe(true);
  });

  it("keeps credentials and magic-link failures on the global toast path", () => {
    expect(authErrorNeedsRecoveryActions("credentials")).toBe(false);
    expect(authErrorNeedsRecoveryActions("magic_link")).toBe(false);
    expect(authErrorNeedsRecoveryActions("generic")).toBe(false);
  });
});
