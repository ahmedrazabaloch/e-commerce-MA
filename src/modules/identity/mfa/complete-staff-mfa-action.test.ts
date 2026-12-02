import { beforeEach, describe, expect, it, vi } from "vitest";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { StaffMfaError } from "@/modules/identity/mfa/staff-mfa";
import { AuthRateLimitedError } from "@/modules/identity/rate-limit";

const auth = vi.hoisted(() => vi.fn());
const signIn = vi.hoisted(() => vi.fn());
const requireAuthSecret = vi.hoisted(() => vi.fn());
const getPrismaClient = vi.hoisted(() => vi.fn());
const completeStaffMfaLogin = vi.hoisted(() => vi.fn());
const setAuthToastFlash = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  getPrismaClient: (...args: unknown[]) => getPrismaClient(...args),
}));

vi.mock("@/modules/identity/auth", () => ({
  auth: (...args: unknown[]) => auth(...args),
  signIn: (...args: unknown[]) => signIn(...args),
}));

vi.mock("@/modules/identity/auth-config", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/identity/auth-config")
  >("@/modules/identity/auth-config");
  return {
    ...actual,
    requireAuthSecret: (...args: unknown[]) => requireAuthSecret(...args),
  };
});

vi.mock("@/modules/identity/mfa/complete-staff-mfa", () => ({
  completeStaffMfaLogin: (...args: unknown[]) => completeStaffMfaLogin(...args),
}));

vi.mock("@/modules/identity/auth-toast-flash", () => ({
  setAuthToastFlash: (...args: unknown[]) => setAuthToastFlash(...args),
}));

describe("completeStaffMfaAction", () => {
  beforeEach(() => {
    auth.mockReset();
    signIn.mockReset();
    requireAuthSecret.mockReset();
    getPrismaClient.mockReset();
    completeStaffMfaLogin.mockReset();
    setAuthToastFlash.mockReset();

    getPrismaClient.mockReturnValue({});
    requireAuthSecret.mockReturnValue("test-auth-secret");
    auth.mockResolvedValue({
      typ: MFA_PENDING_TYP,
      user: { id: "user-1" },
      challengeId: "challenge-1",
    });
  });

  it("returns a typed validation result for invalid TOTP instead of throwing", async () => {
    completeStaffMfaLogin.mockRejectedValue(
      new StaffMfaError("Invalid TOTP code."),
    );

    const { completeStaffMfaAction } =
      await import("@/modules/identity/mfa/complete-staff-mfa-action");

    await expect(
      completeStaffMfaAction({ totpCode: "000000", callbackUrl: "/admin" }),
    ).resolves.toEqual({
      ok: false,
      error: "Invalid TOTP code.",
      code: "VALIDATION",
    });
    expect(signIn).not.toHaveBeenCalled();
    expect(setAuthToastFlash).not.toHaveBeenCalled();
  });

  it("returns a typed rate-limit result for AuthRateLimitedError", async () => {
    completeStaffMfaLogin.mockRejectedValue(
      new AuthRateLimitedError(
        "Too many authentication attempts. Try again later.",
      ),
    );

    const { completeStaffMfaAction } =
      await import("@/modules/identity/mfa/complete-staff-mfa-action");

    await expect(
      completeStaffMfaAction({ totpCode: "123456", callbackUrl: "/admin" }),
    ).resolves.toEqual({
      ok: false,
      error: "Too many authentication attempts. Try again later.",
      code: "RATE_LIMITED",
    });
    expect(setAuthToastFlash).not.toHaveBeenCalled();
  });

  it("returns a safe generic result for unexpected failures", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    completeStaffMfaLogin.mockRejectedValue(
      new Error("database connection exploded"),
    );

    const { completeStaffMfaAction } =
      await import("@/modules/identity/mfa/complete-staff-mfa-action");

    await expect(
      completeStaffMfaAction({ totpCode: "123456", callbackUrl: "/admin" }),
    ).resolves.toEqual({
      ok: false,
      error: "Unable to verify MFA right now. Please try again.",
      code: "INTERNAL",
    });
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("completes a valid OTP path with upgrade sign-in, flash, and explicit redirectTo", async () => {
    completeStaffMfaLogin.mockResolvedValue({
      userId: "user-1",
      sid: "sid-1",
      upgradeToken: "upgrade-token",
    });
    signIn.mockResolvedValue(undefined);
    setAuthToastFlash.mockResolvedValue(undefined);

    const { completeStaffMfaAction } =
      await import("@/modules/identity/mfa/complete-staff-mfa-action");

    await expect(
      completeStaffMfaAction({
        totpCode: "123456",
        callbackUrl: "/admin/newsletter",
      }),
    ).resolves.toEqual({
      ok: true,
      redirectTo: "/admin/newsletter",
    });

    expect(signIn).toHaveBeenCalledWith("mfa-upgrade", {
      upgradeToken: "upgrade-token",
      redirect: false,
    });
    expect(setAuthToastFlash).toHaveBeenCalledWith("mfa_verified");
  });

  it("maps missing pending session to a typed validation failure", async () => {
    auth.mockResolvedValue(null);

    const { completeStaffMfaAction } =
      await import("@/modules/identity/mfa/complete-staff-mfa-action");

    await expect(
      completeStaffMfaAction({ totpCode: "123456" }),
    ).resolves.toEqual({
      ok: false,
      error: "MFA completion requires an authenticated mfa_pending session.",
      code: "VALIDATION",
    });
  });
});
