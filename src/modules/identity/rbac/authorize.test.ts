import { describe, expect, it } from "vitest";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import {
  isMfaPendingClaims,
  requireStaffPermission,
} from "@/modules/identity/rbac/authorize";

describe("MFA-pending authorization isolation", () => {
  it("detects MFA-pending claims", () => {
    expect(isMfaPendingClaims({ typ: MFA_PENDING_TYP })).toBe(true);
    expect(isMfaPendingClaims({ typ: "session", sid: "x", sub: "u" })).toBe(
      false,
    );
  });

  it("rejects staff permission checks for MFA-pending tokens without DB access", async () => {
    await expect(
      requireStaffPermission(
        {} as never,
        { typ: MFA_PENDING_TYP, sub: "user-1", challengeId: "c1" },
        "admin.access",
      ),
    ).rejects.toMatchObject({
      name: "AuthorizationError",
      code: "MFA_PENDING",
    });
  });

  it("marks missing claims as unauthenticated without DB access", async () => {
    await expect(
      requireStaffPermission({} as never, { typ: "session" }, "admin.access"),
    ).rejects.toMatchObject({
      name: "AuthorizationError",
      code: "UNAUTHENTICATED",
    });
  });
});
