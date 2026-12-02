import { describe, expect, it } from "vitest";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { resolveStorefrontAuthViewer } from "@/modules/storefront/auth-viewer";

describe("resolveStorefrontAuthViewer", () => {
  it("marks anonymous viewers as unauthenticated without Admin", () => {
    expect(resolveStorefrontAuthViewer(null)).toEqual({
      authenticated: false,
      showAdminLink: false,
      displayName: null,
    });
    expect(resolveStorefrontAuthViewer(undefined)).toEqual({
      authenticated: false,
      showAdminLink: false,
      displayName: null,
    });
  });

  it("shows My Account chrome for authenticated CUSTOMER without Admin", () => {
    expect(
      resolveStorefrontAuthViewer({
        user: { id: "cust-1", email: "c@example.com", name: "Ayesha Khan" },
        expires: "2099-01-01T00:00:00.000Z",
        typ: "session",
        kind: "CUSTOMER",
      }),
    ).toEqual({
      authenticated: true,
      showAdminLink: false,
      displayName: "Ayesha Khan",
    });
  });

  it("hides Admin for staff with pending MFA", () => {
    expect(
      resolveStorefrontAuthViewer({
        user: { id: "staff-1", email: "s@example.com", name: "Staff User" },
        expires: "2099-01-01T00:00:00.000Z",
        typ: MFA_PENDING_TYP,
        kind: undefined,
      }),
    ).toEqual({
      authenticated: true,
      showAdminLink: false,
      displayName: "Staff User",
    });
  });

  it("shows Admin link only for fully authenticated STAFF sessions", () => {
    expect(
      resolveStorefrontAuthViewer({
        user: { id: "staff-2", email: "s@example.com", name: "Ahmed Raza" },
        expires: "2099-01-01T00:00:00.000Z",
        typ: "session",
        kind: "STAFF",
      }),
    ).toEqual({
      authenticated: true,
      showAdminLink: true,
      displayName: "Ahmed Raza",
    });
  });

  it("never trusts client-like role labels without session typ/kind", () => {
    expect(
      resolveStorefrontAuthViewer({
        user: { id: "x", email: "x@example.com", name: "ADMIN" },
        expires: "2099-01-01T00:00:00.000Z",
      }),
    ).toEqual({
      authenticated: true,
      showAdminLink: false,
      displayName: "ADMIN",
    });
  });

  it("falls back to null displayName when name is blank", () => {
    expect(
      resolveStorefrontAuthViewer({
        user: { id: "cust-2", email: "c@example.com", name: "   " },
        expires: "2099-01-01T00:00:00.000Z",
        typ: "session",
        kind: "CUSTOMER",
      }).displayName,
    ).toBeNull();
  });
});
