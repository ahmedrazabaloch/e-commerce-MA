import { beforeEach, describe, expect, it, vi } from "vitest";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { requireStaffPermission } from "@/modules/identity/rbac/authorize";
import {
  resolvePostLoginDestination,
  sanitizeCallbackUrl,
} from "@/modules/identity/auth-redirect";
import { resolveStorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import { UTILITY_LINKS } from "@/modules/storefront/navigation";

vi.mock("@/modules/identity/rbac/authorize", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/identity/rbac/authorize")
  >("@/modules/identity/rbac/authorize");
  return {
    ...actual,
    requireStaffPermission: vi.fn(),
  };
});

/**
 * Behavioral contracts for session-aware storefront chrome and login gate.
 * UI components consume resolveStorefrontAuthViewer; destinations use existing resolver.
 */
describe("storefront auth chrome contracts", () => {
  beforeEach(() => {
    vi.mocked(requireStaffPermission).mockReset();
    vi.mocked(requireStaffPermission).mockResolvedValue({
      userId: "s2",
      sessionControlId: "sid-1",
    });
  });

  it("anonymous chrome targets login and signup entry points", () => {
    const viewer = resolveStorefrontAuthViewer(null);
    expect(viewer.authenticated).toBe(false);
    expect(UTILITY_LINKS.login).toBe("/auth/login");
    expect(UTILITY_LINKS.signup).toBe("/auth/login?mode=register");
    expect(UTILITY_LINKS.account).toBe("/account");
  });

  it("authenticated customer chrome uses account without admin", () => {
    const viewer = resolveStorefrontAuthViewer({
      user: { id: "c1", email: "c@example.com" },
      expires: "2099-01-01T00:00:00.000Z",
      typ: "session",
      kind: "CUSTOMER",
    });
    expect(viewer).toEqual({
      authenticated: true,
      showAdminLink: false,
      displayName: null,
    });
  });

  it("authenticated customer opening login resolves to a safe customer destination", async () => {
    const prisma = { staffMfa: { findUnique: viFindUniqueUnused } };
    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "c1", typ: "session", kind: "CUSTOMER" },
        "/auth/login",
      ),
    ).resolves.toEqual({ outcome: "redirect", path: "/" });

    expect(sanitizeCallbackUrl("/auth/login")).toBe("/");
    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "c1", typ: "session", kind: "CUSTOMER" },
        "/account",
      ),
    ).resolves.toEqual({ outcome: "redirect", path: "/account" });
  });

  it("customer account destination never elevates to admin", async () => {
    const prisma = { staffMfa: { findUnique: viFindUniqueUnused } };
    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "c1", typ: "session", kind: "CUSTOMER" },
        "/admin",
      ),
    ).resolves.toEqual({ outcome: "redirect", path: "/" });
  });

  it("staff with pending MFA is routed to MFA and not shown Admin chrome", async () => {
    const viewer = resolveStorefrontAuthViewer({
      user: { id: "s1", email: "s@example.com" },
      expires: "2099-01-01T00:00:00.000Z",
      typ: MFA_PENDING_TYP,
    });
    expect(viewer.showAdminLink).toBe(false);

    const prisma = {
      staffMfa: {
        findUnique: async () => null,
      },
    };
    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "s1", typ: MFA_PENDING_TYP },
        "/account",
      ),
    ).resolves.toEqual({
      outcome: "redirect",
      path: "/auth/mfa/enroll?callbackUrl=%2Faccount",
    });
  });

  it("fully authenticated staff can prefer admin destination when authorized", async () => {
    const viewer = resolveStorefrontAuthViewer({
      user: { id: "s2", email: "s@example.com" },
      expires: "2099-01-01T00:00:00.000Z",
      typ: "session",
      kind: "STAFF",
    });
    expect(viewer.showAdminLink).toBe(true);

    const prisma = { staffMfa: { findUnique: viFindUniqueUnused } };
    await expect(
      resolvePostLoginDestination(
        prisma as never,
        {
          userId: "s2",
          typ: "session",
          kind: "STAFF",
          sid: "sid-1",
        },
        "/admin",
      ),
    ).resolves.toEqual({ outcome: "redirect", path: "/admin" });
  });
});

async function viFindUniqueUnused(): Promise<null> {
  return null;
}
