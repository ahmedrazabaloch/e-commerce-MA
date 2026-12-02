/**
 * One-time auth toast flash codes.
 * Server sets an allowlisted code after a confirmed auth outcome; the client
 * maps it to safe copy and clears it. Never store user-controlled strings.
 */

export const AUTH_TOAST_FLASH_COOKIE = "ma_auth_toast_flash";

export const AUTH_TOAST_FLASH_CODES = [
  "signed_in",
  "signed_out",
  "mfa_verified",
] as const;

export type AuthToastFlashCode = (typeof AUTH_TOAST_FLASH_CODES)[number];

export type AuthToastFlashPayload = {
  variant: "SUCCESS" | "INFO";
  message: string;
  id: string;
};

const FLASH_COPY: Record<AuthToastFlashCode, AuthToastFlashPayload> = {
  signed_in: {
    variant: "SUCCESS",
    message: "Signed in successfully.",
    id: "auth-signed-in",
  },
  signed_out: {
    variant: "SUCCESS",
    message: "Signed out successfully.",
    id: "auth-signed-out",
  },
  mfa_verified: {
    variant: "SUCCESS",
    message: "MFA verified. Continuing to admin.",
    id: "auth-mfa-verified",
  },
};

export function isAuthToastFlashCode(
  value: string,
): value is AuthToastFlashCode {
  return (AUTH_TOAST_FLASH_CODES as readonly string[]).includes(value);
}

export function resolveAuthToastFlash(
  code: string | null | undefined,
): AuthToastFlashPayload | null {
  if (!code || !isAuthToastFlashCode(code)) {
    return null;
  }
  return FLASH_COPY[code];
}

export async function setAuthToastFlash(
  code: AuthToastFlashCode,
): Promise<void> {
  const { cookies } = await import("next/headers");
  const jar = await cookies();
  jar.set(AUTH_TOAST_FLASH_COOKIE, code, {
    httpOnly: false,
    sameSite: "lax",
    path: "/",
    maxAge: 60,
    secure: process.env.NODE_ENV === "production",
  });
}

/** Browser-only: read allowlisted flash code and clear the cookie. */
export function consumeAuthToastFlashFromDocument(): AuthToastFlashPayload | null {
  if (typeof document === "undefined") {
    return null;
  }

  const parts = document.cookie.split(";").map((part) => part.trim());
  const prefix = `${AUTH_TOAST_FLASH_COOKIE}=`;
  const match = parts.find((part) => part.startsWith(prefix));
  if (!match) {
    return null;
  }

  const raw = decodeURIComponent(match.slice(prefix.length));
  const payload = resolveAuthToastFlash(raw);

  document.cookie = `${AUTH_TOAST_FLASH_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;

  return payload;
}
