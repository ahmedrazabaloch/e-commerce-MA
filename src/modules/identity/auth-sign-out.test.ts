import { beforeEach, describe, expect, it, vi } from "vitest";

const signOut = vi.hoisted(() => vi.fn());

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {
    type = "AuthError";
  },
}));

vi.mock("@/modules/identity/auth", () => ({
  signIn: vi.fn(),
  signOut: (...args: unknown[]) => signOut(...args),
  auth: vi.fn(),
  handlers: {},
}));

describe("signOutAction", () => {
  beforeEach(() => {
    signOut.mockReset();
    signOut.mockResolvedValue(undefined);
  });

  it("signs out through Auth.js and redirects to the storefront home", async () => {
    const { signOutAction } = await import("@/modules/identity/auth-actions");
    await signOutAction();
    expect(signOut).toHaveBeenCalledWith({ redirectTo: "/" });
  });
});
