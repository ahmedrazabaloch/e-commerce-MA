import { describe, expect, it } from "vitest";
import {
  mintStaffSessionUpgradeToken,
  verifyStaffSessionUpgradeToken,
} from "@/modules/identity/mfa/staff-session-upgrade-token";

describe("staff session upgrade token", () => {
  const secret = "test-auth-secret-for-mfa-upgrade-tokens";

  it("round-trips a server-minted token", () => {
    const token = mintStaffSessionUpgradeToken({
      userId: "user-1",
      sid: "sid-1",
      secret,
    });
    expect(verifyStaffSessionUpgradeToken(token, secret)).toEqual({
      userId: "user-1",
      sid: "sid-1",
    });
  });

  it("rejects tokens forged with the wrong secret", () => {
    const token = mintStaffSessionUpgradeToken({
      userId: "user-1",
      sid: "sid-1",
      secret,
    });
    expect(() =>
      verifyStaffSessionUpgradeToken(token, "wrong-secret"),
    ).toThrow();
  });
});
