import { beforeEach, describe, expect, it, vi } from "vitest";

const signOut = vi.hoisted(() => vi.fn());
const setAuthToastFlash = vi.hoisted(() => vi.fn());
const redirect = vi.hoisted(() => vi.fn());

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {
    type = "AuthError";
  },
}));

vi.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => redirect(...args),
}));

vi.mock("@/modules/identity/auth", () => ({
  signIn: vi.fn(),
  signOut: (...args: unknown[]) => signOut(...args),
  auth: vi.fn(),
  handlers: {},
}));

vi.mock("@/modules/identity/auth-toast-flash", () => ({
  setAuthToastFlash: (...args: unknown[]) => setAuthToastFlash(...args),
}));

describe("signOutAction", () => {
  beforeEach(() => {
    signOut.mockReset();
    setAuthToastFlash.mockReset();
    redirect.mockReset();
    signOut.mockResolvedValue(undefined);
    setAuthToastFlash.mockResolvedValue(undefined);
    redirect.mockImplementation((path: string) => {
      const error = new Error(`NEXT_REDIRECT;${path}`);
      (error as { digest?: string }).digest = `NEXT_REDIRECT;${path}`;
      throw error;
    });
  });

  it("signs out, sets flash only after success, then redirects home", async () => {
    const { signOutAction } = await import("@/modules/identity/auth-actions");
    await expect(signOutAction()).rejects.toMatchObject({
      digest: "NEXT_REDIRECT;/",
    });
    expect(signOut).toHaveBeenCalledWith({ redirect: false });
    expect(setAuthToastFlash).toHaveBeenCalledWith("signed_out");
    expect(redirect).toHaveBeenCalledWith("/");
    expect(setAuthToastFlash.mock.invocationCallOrder[0]).toBeGreaterThan(
      signOut.mock.invocationCallOrder[0]!,
    );
  });

  it("does not set a success flash when Auth.js sign-out fails", async () => {
    signOut.mockRejectedValue(new Error("sign-out failed"));
    const { signOutAction } = await import("@/modules/identity/auth-actions");
    await expect(signOutAction()).rejects.toThrow("sign-out failed");
    expect(setAuthToastFlash).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });
});
