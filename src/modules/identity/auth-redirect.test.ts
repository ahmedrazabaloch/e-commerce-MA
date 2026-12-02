import { describe, expect, it, vi } from "vitest";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import {
  buildAuthContinuePath,
  buildLoginPath,
  resolvePostLoginDestination,
  sanitizeAuthJsRedirectPath,
  sanitizeCallbackUrl,
} from "@/modules/identity/auth-redirect";

describe("auth redirect sanitization and routing", () => {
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
    ).resolves.toBe("/auth/mfa/enroll?callbackUrl=%2Fadmin");

    prisma.staffMfa.findUnique.mockResolvedValue({ verifiedAt: new Date() });
    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "u1", typ: MFA_PENDING_TYP },
        "/admin",
      ),
    ).resolves.toBe("/auth/mfa?callbackUrl=%2Fadmin");
  });

  it("routes authenticated staff to admin and customers away from admin", async () => {
    const prisma = { staffMfa: { findUnique: vi.fn() } };

    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "staff", typ: "session", kind: "STAFF" },
        "/admin",
      ),
    ).resolves.toBe("/admin");

    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "cust", typ: "session", kind: "CUSTOMER" },
        "/admin",
      ),
    ).resolves.toBe("/");

    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "cust", typ: "session", kind: "CUSTOMER" },
        "/collections/formals",
      ),
    ).resolves.toBe("/collections/formals");
  });

  it("does not trust client role labels without session kind/typ", async () => {
    const prisma = { staffMfa: { findUnique: vi.fn() } };
    await expect(
      resolvePostLoginDestination(
        prisma as never,
        { userId: "u", typ: "session", kind: "CUSTOMER" },
        "/admin?role=STAFF",
      ),
    ).resolves.toBe("/");
  });
});
