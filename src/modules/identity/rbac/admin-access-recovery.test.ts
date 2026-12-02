import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADMIN_ACCESS_RESTRICTED_PATH,
  STAFF_ACCESS_DENIED_ERROR,
  STAFF_SESSION_EXPIRED_ERROR,
} from "@/modules/identity/auth-redirect";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { SessionControlError } from "@/modules/identity/session/session-control";

const redirect = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => redirect(...args),
}));

describe("admin access recovery redirects", () => {
  beforeEach(() => {
    redirect.mockReset();
    redirect.mockImplementation((path: string) => {
      const error = new Error(`NEXT_REDIRECT;${path}`);
      (error as { digest?: string }).digest = `NEXT_REDIRECT;${path}`;
      throw error;
    });
  });

  it("maps shell session-control failures to the session-expired recovery URL", async () => {
    const { redirectForAdminShellAccessFailure } =
      await import("@/modules/identity/rbac/admin-access-recovery");

    expect(() =>
      redirectForAdminShellAccessFailure(
        new SessionControlError("Session absolute lifetime expired."),
      ),
    ).toThrow();
    expect(redirect).toHaveBeenCalledWith(
      expect.stringContaining(`error=${STAFF_SESSION_EXPIRED_ERROR}`),
    );
    expect(redirect.mock.calls[0]?.[0]).not.toContain("callbackUrl=");
  });

  it("maps shell authorization failures to staff_access_denied without admin callback", async () => {
    const { redirectForAdminShellAccessFailure } =
      await import("@/modules/identity/rbac/admin-access-recovery");

    expect(() =>
      redirectForAdminShellAccessFailure(
        new AuthorizationError(
          "Missing permission: admin.access",
          "PERMISSION_DENIED",
        ),
      ),
    ).toThrow();
    expect(redirect).toHaveBeenCalledWith(
      expect.stringContaining(`error=${STAFF_ACCESS_DENIED_ERROR}`),
    );
    expect(redirect.mock.calls[0]?.[0]).not.toContain("%2Fadmin");
  });

  it("maps section permission denial to the in-admin restricted page", async () => {
    const { redirectForAdminSectionAccessFailure } =
      await import("@/modules/identity/rbac/admin-access-recovery");

    expect(() =>
      redirectForAdminSectionAccessFailure(
        new AuthorizationError(
          "Missing permission: admin.newsletter.manage",
          "PERMISSION_DENIED",
        ),
      ),
    ).toThrow();
    expect(redirect).toHaveBeenCalledWith(ADMIN_ACCESS_RESTRICTED_PATH);
  });

  it("maps section session-control failures to session-expired recovery", async () => {
    const { redirectForAdminSectionAccessFailure } =
      await import("@/modules/identity/rbac/admin-access-recovery");

    expect(() =>
      redirectForAdminSectionAccessFailure(
        new SessionControlError("Session has been revoked."),
      ),
    ).toThrow();
    expect(redirect).toHaveBeenCalledWith(
      expect.stringContaining(`error=${STAFF_SESSION_EXPIRED_ERROR}`),
    );
  });

  it("maps non-permission section authorization failures to shell recovery", async () => {
    const { redirectForAdminSectionAccessFailure } =
      await import("@/modules/identity/rbac/admin-access-recovery");

    expect(() =>
      redirectForAdminSectionAccessFailure(
        new AuthorizationError(
          "Active staff profile required.",
          "PROFILE_INACTIVE",
        ),
      ),
    ).toThrow();
    expect(redirect).toHaveBeenCalledWith(
      expect.stringContaining(`error=${STAFF_ACCESS_DENIED_ERROR}`),
    );
  });
});
