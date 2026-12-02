import { describe, expect, it } from "vitest";
import {
  AUTH_TOAST_FLASH_COOKIE,
  isAuthToastFlashCode,
  resolveAuthToastFlash,
} from "@/modules/identity/auth-toast-flash";

describe("auth toast flash allowlist", () => {
  it("accepts only known flash codes", () => {
    expect(isAuthToastFlashCode("signed_in")).toBe(true);
    expect(isAuthToastFlashCode("signed_out")).toBe(true);
    expect(isAuthToastFlashCode("mfa_verified")).toBe(true);
    expect(isAuthToastFlashCode("Signed In")).toBe(false);
    expect(isAuthToastFlashCode("alert(1)")).toBe(false);
  });

  it("maps codes to safe copy and rejects unknown values", () => {
    expect(resolveAuthToastFlash("signed_in")).toEqual({
      variant: "SUCCESS",
      message: "Signed in successfully.",
      id: "auth-signed-in",
    });
    expect(resolveAuthToastFlash("mfa_verified")?.message).toContain("MFA");
    expect(resolveAuthToastFlash("nope")).toBeNull();
    expect(resolveAuthToastFlash(null)).toBeNull();
  });

  it("uses a stable cookie name", () => {
    expect(AUTH_TOAST_FLASH_COOKIE).toBe("ma_auth_toast_flash");
  });
});
