import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSrc(...parts: string[]): string {
  return fs.readFileSync(path.join(process.cwd(), ...parts), "utf8");
}

describe("Phase D4-A auth toast integration contracts", () => {
  it("keeps AuthErrorToast for actionable login recovery only", () => {
    const login = readSrc("src/components/auth/login-form.tsx");
    const authToast = readSrc("src/components/auth/auth-error-toast.tsx");

    expect(authToast).toContain("export function AuthErrorToast");
    expect(authToast).toContain("Retry Google");
    expect(authToast).toContain("Use email sign-in");
    expect(login).toContain("AuthErrorToast");
    expect(login).toContain("authErrorNeedsRecoveryActions");
    expect(login).toContain("showAuthErrorToast");
    expect(login).toContain('from "@/components/notifications/toast"');
    expect(login).toContain("toast.error");
    expect(login).toContain("toast.success");
    expect(login).toContain("toast.warning");
  });

  it("does not inspect NEXT_REDIRECT digests in auth client components", () => {
    const login = readSrc("src/components/auth/login-form.tsx");
    const mfa = readSrc("src/app/auth/mfa/mfa-verify-client.tsx");
    const enroll = readSrc("src/app/auth/mfa/enroll/enroll-client.tsx");
    const signOut = readSrc("src/components/auth/sign-out-button.tsx");

    for (const source of [login, mfa, enroll, signOut]) {
      expect(source).not.toContain("NEXT_REDIRECT");
      expect(source).not.toContain("digest");
    }
  });

  it("uses explicit MFA success redirectTo and preserves inline field errors", () => {
    const action = readSrc(
      "src/modules/identity/mfa/complete-staff-mfa-action.ts",
    );
    const client = readSrc("src/app/auth/mfa/mfa-verify-client.tsx");

    expect(action).toContain("redirectTo: string");
    expect(action).toContain('setAuthToastFlash("mfa_verified")');
    expect(action).not.toContain("redirect(safeStaffDestination)");
    expect(client).toContain("window.location.assign(result.redirectTo)");
    expect(client).toContain('id="mfa-verify-error"');
    expect(client).toContain("aria-invalid");
    expect(client).toContain("toast.error");
    expect(client).toContain("toast.warning");
    expect(client).not.toContain("AuthErrorToast");
  });

  it("sets sign-out flash only after Auth.js sign-out succeeds", () => {
    const actions = readSrc("src/modules/identity/auth-actions.ts");
    expect(actions).toContain("await signOut({ redirect: false })");
    expect(actions).toContain('await setAuthToastFlash("signed_out")');
    expect(actions.indexOf("await signOut({ redirect: false })")).toBeLessThan(
      actions.indexOf('await setAuthToastFlash("signed_out")'),
    );
  });

  it("avoids duplicate session-expired announcements", () => {
    const page = readSrc("src/app/auth/login/page.tsx");
    const form = readSrc("src/components/auth/login-form.tsx");
    expect(page).toContain('aria-hidden="true"');
    expect(page).toContain("showSessionExpiredToast=");
    expect(form).toContain("showSessionExpiredToast");
    expect(form).toContain("toast.warning(SESSION_EXPIRED_MESSAGE");
  });

  it("mounts the auth flash listener with the shared toast provider", () => {
    const provider = readSrc("src/components/notifications/toast-provider.tsx");
    expect(provider).toContain("AuthToastFlashListener");
  });
});
