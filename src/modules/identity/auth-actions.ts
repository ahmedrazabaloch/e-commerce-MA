"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/modules/identity/auth";
import {
  AuthConfigurationError,
  googleUnavailableMessage,
  isGoogleAuthConfigured,
  isMagicLinkConfigured,
  magicLinkUnavailableMessage,
  requireAuthSecret,
} from "@/modules/identity/auth-config";
import {
  buildAuthContinuePath,
  DEFAULT_CUSTOMER_PATH,
  sanitizeCallbackUrl,
} from "@/modules/identity/auth-redirect";
import { setAuthToastFlash } from "@/modules/identity/auth-toast-flash";

export type AuthActionResult =
  | { ok: true; redirectTo?: string }
  | {
      ok: false;
      error: string;
      code: "CONFIG" | "CREDENTIALS" | "PROVIDER" | "RATE_LIMIT" | "INTERNAL";
    };

function mapAuthError(error: unknown): AuthActionResult {
  if (error instanceof AuthConfigurationError) {
    // Prefer stable user-facing copy; never leak config internals.
    if (/AUTH_SECRET|authentication/i.test(error.message)) {
      return {
        ok: false,
        error:
          "Sign-in is temporarily unavailable. Please try again shortly, or use another available method.",
        code: "CONFIG",
      };
    }
    return { ok: false, error: error.message, code: "CONFIG" };
  }
  if (error instanceof AuthError) {
    const type = error.type;
    if (type === "CredentialsSignin") {
      return {
        ok: false,
        error: "Invalid email or password. Please try again.",
        code: "CREDENTIALS",
      };
    }
    if (type === "AccessDenied") {
      return {
        ok: false,
        error:
          "Sign-in was denied for this account. Please try a different method.",
        code: "CREDENTIALS",
      };
    }
    if (
      type === "OAuthCallbackError" ||
      type === "OAuthSignInError" ||
      type === "CallbackRouteError" ||
      /oauth|callback/i.test(type)
    ) {
      return {
        ok: false,
        error: googleUnavailableMessage(),
        code: "PROVIDER",
      };
    }
    return {
      ok: false,
      error: "Unable to complete sign-in. Please try again.",
      code: "INTERNAL",
    };
  }
  if (error instanceof Error && /rate|too many/i.test(error.message)) {
    return {
      ok: false,
      error: "Too many attempts. Please wait and try again.",
      code: "RATE_LIMIT",
    };
  }
  return {
    ok: false,
    error: "Unable to complete sign-in. Please try again.",
    code: "INTERNAL",
  };
}

export async function signInWithMagicLinkAction(input: {
  email: string;
  callbackUrl?: string | null;
}): Promise<AuthActionResult> {
  try {
    requireAuthSecret();
    if (!isMagicLinkConfigured()) {
      return {
        ok: false,
        error: magicLinkUnavailableMessage(),
        code: "CONFIG",
      };
    }

    const email = input.email.normalize("NFKC").toLowerCase().trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        ok: false,
        error: "Enter a valid email address.",
        code: "CREDENTIALS",
      };
    }

    const continuePath = buildAuthContinuePath(input.callbackUrl);
    await signIn("nodemailer", {
      email,
      redirectTo: continuePath,
      redirect: false,
    });

    return { ok: true };
  } catch (error: unknown) {
    // Auth.js may throw NEXT_REDIRECT even with redirect:false for email provider
    // in some versions; treat successful redirect as ok for verify-request flow.
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string" &&
      (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      return { ok: true };
    }
    return mapAuthError(error);
  }
}

export async function signInWithCredentialsAction(input: {
  email: string;
  password: string;
  callbackUrl?: string | null;
}): Promise<AuthActionResult> {
  try {
    requireAuthSecret();
    const email = input.email.normalize("NFKC").toLowerCase().trim();
    if (!email || !input.password) {
      return {
        ok: false,
        error: "Email and password are required.",
        code: "CREDENTIALS",
      };
    }

    const continuePath = buildAuthContinuePath(input.callbackUrl);
    const result = await signIn("credentials", {
      email,
      password: input.password,
      redirectTo: continuePath,
      redirect: false,
    });

    if (
      result &&
      typeof result === "object" &&
      "error" in result &&
      result.error
    ) {
      return {
        ok: false,
        error: "Invalid email or password. Please try again.",
        code: "CREDENTIALS",
      };
    }

    // Success toast flash is set on /auth/continue after server-side routing.
    return { ok: true, redirectTo: continuePath };
  } catch (error: unknown) {
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string" &&
      (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }
    return mapAuthError(error);
  }
}

export async function signInWithGoogleAction(input: {
  callbackUrl?: string | null;
}): Promise<AuthActionResult> {
  try {
    requireAuthSecret();
    if (!isGoogleAuthConfigured()) {
      return {
        ok: false,
        error: googleUnavailableMessage(),
        code: "CONFIG",
      };
    }

    const continuePath = buildAuthContinuePath(input.callbackUrl);
    await signIn("google", { redirectTo: continuePath });
    return { ok: true };
  } catch (error: unknown) {
    if (
      error &&
      typeof error === "object" &&
      "digest" in error &&
      typeof (error as { digest?: unknown }).digest === "string" &&
      (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }
    return mapAuthError(error);
  }
}

/** Safe relative callback for login forms (no privilege meaning). */
export async function resolveLoginCallbackUrl(
  raw: string | null | undefined,
): Promise<string> {
  return sanitizeCallbackUrl(raw);
}

/**
 * Official Auth.js server sign-out. Redirects to the storefront home.
 * Does not accept client-supplied destinations.
 * Toast flash is set only after Auth.js sign-out succeeds.
 */
export async function signOutAction(): Promise<void> {
  const { redirect } = await import("next/navigation");
  await signOut({ redirect: false });
  await setAuthToastFlash("signed_out");
  redirect(DEFAULT_CUSTOMER_PATH);
}
