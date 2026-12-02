import { beforeEach, describe, expect, it, vi } from "vitest";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import {
  AuthorizationError,
  requireStaffPermission,
} from "@/modules/identity/rbac/authorize";
import { SessionControlError } from "@/modules/identity/session/session-control";
import {
  buildAuthContinuePath,
  buildLoginPath,
  buildStaffAccessDeniedLoginPath,
  resolvePostLoginDestination,
  sanitizeAuthJsRedirectPath,
  sanitizeCallbackUrl,
  STAFF_ACCESS_DENIED_ERROR,
} from "@/modules/identity/auth-redirect";

vi.mock("@/modules/identity/rbac/authorize", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/identity/rbac/authorize")
  >("@/modules/identity/rbac/authorize");
  return {
    ...actual,
    requireStaffPermission: vi.fn(),
  };
});

describe("auth redirect sanitization and routing", () => {
  beforeEach(() => {
    vi.mocked(requireStaffPermission).mockReset();
    vi.mocked(requireStaffPermission).mockResolvedValue({
      userId: "staff",
      sessionControlId: "sid-1",
    });
  });

  it("rejects open redirects and auth entry loops for callbacks", () => {
    expect(sanitizeCallbackUrl("https://evil.example/phish")).toBe("/");
    expect(sanitizeCallbackUrl("//evil.example")).toBe("/");
    expect(sanitizeCallbackUrl("/auth/login")).toBe("/");
    expect(sanitizeCallbackUrl("/admin")).toBe("/admin");
    expect(sanitizeCallbackUrl("/collections/formals")).toBe(
      "/collections/formals",
    );
  });

  it("allows Auth.js continue paths while still rejecting absolute URLs", () => {
    expect(
      sanitizeAuthJsRedirectPath("/auth/continue?callbackUrl=%2Fadmin"),
    ).toBe("/auth/continue?callbackUrl=%2Fadmin");
    expect(sanitizeAuthJsRedirectPath("https://evil.example")).toBe("/");
  });

  it("builds continue and login paths with encoded callbackUrl", () => {
    expect(buildAuthContinuePath("/admin")).toBe(
      "/auth/continue?callbackUrl=%2Fadmin",
    );
    expect(buildLoginPath("/admin")).toBe("/auth/login?callbackUrl=%2Fadmin");
    expect(buildStaffAccessDeniedLoginPath()).toBe(
      `/auth/login?error=${STAFF_ACCESS_DENIED_ERROR}`,
    );
  });

  it("routes MFA-pending staff to enroll or verify and preserves callback", async () => {
    const prisma = {
      staffMfa: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
    };

    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "u1", typ: MFA_PENDING_TYP, kind: undefined },
        "/admin",
      ),
    ).resolves.toEqual({
      outcome: "redirect",
      path: "/auth/mfa/enroll?callbackUrl=%2Fadmin",
    });

    prisma.staffMfa.findUnique.mockResolvedValue({ verifiedAt: new Date() });
    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "u1", typ: MFA_PENDING_TYP },
        "/admin/appointments",
      ),
    ).resolves.toEqual({
      outcome: "redirect",
      path: "/auth/mfa?callbackUrl=%2Fadmin%2Fappointments",
    });
    expect(requireStaffPermission).not.toHaveBeenCalled();
  });

  it("routes authorized staff to admin deep links after live admin.access check", async () => {
    const prisma = { staffMfa: { findUnique: vi.fn() } };

    await expect(
      resolvePostLoginDestination(
        prisma as never,
        {
          userId: "staff",
          typ: "session",
          kind: "STAFF",
          sid: "sid-1",
        },
        "/admin/appointments",
      ),
    ).resolves.toEqual({
      outcome: "redirect",
      path: "/admin/appointments",
    });

    expect(requireStaffPermission).toHaveBeenCalledWith(
      prisma,
      { sub: "staff", sid: "sid-1", typ: "session" },
      "admin.access",
    );
  });

  it("does not send staff to admin when live authorization fails", async () => {
    vi.mocked(requireStaffPermission).mockRejectedValue(
      new AuthorizationError(
        "Missing permission: admin.access",
        "PERMISSION_DENIED",
      ),
    );
    const prisma = { staffMfa: { findUnique: vi.fn() } };

    await expect(
      resolvePostLoginDestination(
        prisma as never,
        {
          userId: "staff",
          typ: "session",
          kind: "STAFF",
          sid: "sid-stale",
        },
        "/admin",
      ),
    ).resolves.toEqual({ outcome: "staff_access_denied" });
  });

  it("treats revoked session control as session-expired (no login↔admin loop)", async () => {
    vi.mocked(requireStaffPermission).mockRejectedValue(
      new SessionControlError("Session has been revoked."),
    );
    const prisma = { staffMfa: { findUnique: vi.fn() } };

    await expect(
      resolvePostLoginDestination(
        prisma as never,
        {
          userId: "staff",
          typ: "session",
          kind: "STAFF",
          sid: "sid-revoked",
        },
        "/admin",
      ),
    ).resolves.toEqual({ outcome: "staff_session_expired" });
  });

  it("routes authenticated customers away from admin", async () => {
    const prisma = { staffMfa: { findUnique: vi.fn() } };

    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "cust", typ: "session", kind: "CUSTOMER" },
        "/admin",
      ),
    ).resolves.toEqual({ outcome: "redirect", path: "/" });

    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "cust", typ: "session", kind: "CUSTOMER" },
        "/collections/formals",
      ),
    ).resolves.toEqual({
      outcome: "redirect",
      path: "/collections/formals",
    });
    expect(requireStaffPermission).not.toHaveBeenCalled();
  });

  it("does not trust client role labels without session kind/typ", async () => {
    const prisma = { staffMfa: { findUnique: vi.fn() } };
    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "u", typ: "session", kind: "CUSTOMER" },
        "/admin?role=STAFF",
      ),
    ).resolves.toEqual({ outcome: "redirect", path: "/" });
  });
});
