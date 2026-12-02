"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { AuthErrorToast } from "@/components/auth/auth-error-toast";
import { GoogleIcon } from "@/components/auth/google-icon";
import {
  signInWithCredentialsAction,
  signInWithGoogleAction,
  signInWithMagicLinkAction,
} from "@/modules/identity/auth-actions";
import type { AuthProviderAvailability } from "@/modules/identity/auth-config";
import {
  type AuthUiError,
  CREDENTIALS_FAILED_MESSAGE,
  MAGIC_LINK_FAILED_MESSAGE,
  mapAuthErrorForUi,
} from "@/modules/identity/auth-error-messages";

const inputClass =
  "w-full rounded-sm border border-stone-400/70 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-stone-700";

export function LoginForm({
  availability,
  callbackUrl,
  initialMode = "signin",
  initialErrorCode,
}: {
  availability: AuthProviderAvailability;
  callbackUrl: string;
  initialMode?: "signin" | "register";
  /** Auth.js `?error=` code only — never a raw exception string. */
  initialErrorCode?: string | null;
}) {
  const router = useRouter();
  const emailInputId = useId();
  const emailRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"signin" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resolvedCallbackUrl, setResolvedCallbackUrl] = useState(callbackUrl);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<AuthUiError | null>(() =>
    mapAuthErrorForUi(initialErrorCode, availability),
  );
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    // Restore callbackUrl after OAuth round-trips that drop the query param.
    try {
      const stored = sessionStorage.getItem("ma.auth.callbackUrl");
      if (
        stored &&
        stored.startsWith("/") &&
        !stored.startsWith("//") &&
        !stored.includes("://") &&
        callbackUrl === "/"
      ) {
        setResolvedCallbackUrl(stored);
        const url = new URL(window.location.href);
        url.searchParams.set("callbackUrl", stored);
        window.history.replaceState(
          window.history.state,
          "",
          `${url.pathname}${url.search}${url.hash}`,
        );
      }
    } catch {
      // sessionStorage may be unavailable
    }

    if (!initialErrorCode) {
      return;
    }
    // Clear consumed Auth.js error so refresh does not repeat the toast.
    const url = new URL(window.location.href);
    if (!url.searchParams.has("error")) {
      return;
    }
    url.searchParams.delete("error");
    const next = `${url.pathname}${url.search}${url.hash}`;
    window.history.replaceState(window.history.state, "", next);
  }, [initialErrorCode, callbackUrl]);

  function clearFeedback() {
    setError(null);
    setMessage(null);
  }

  function focusEmailSignIn() {
    clearFeedback();
    setMode("signin");
    window.requestAnimationFrame(() => {
      emailRef.current?.focus();
    });
  }

  function onMagicLink() {
    clearFeedback();
    startTransition(async () => {
      const result = await signInWithMagicLinkAction({
        email,
        callbackUrl: resolvedCallbackUrl,
      });
      if (!result.ok) {
        setError({
          kind: "magic_link",
          message: MAGIC_LINK_FAILED_MESSAGE,
        });
        return;
      }
      setMessage(
        mode === "register"
          ? "Check your email to create your account. The Magic Link expires in 15 minutes."
          : "Check your email for a Magic Link. The link expires in 15 minutes.",
      );
      router.push("/auth/verify-request");
      router.refresh();
    });
  }

  function onPassword(formData: FormData) {
    void formData;
    clearFeedback();
    startTransition(async () => {
      const result = await signInWithCredentialsAction({
        email,
        password,
        callbackUrl: resolvedCallbackUrl,
      });
      if (!result.ok) {
        setError({
          kind: "credentials",
          message:
            result.code === "CREDENTIALS"
              ? CREDENTIALS_FAILED_MESSAGE
              : (mapAuthErrorForUi("CredentialsSignin", availability)
                  ?.message ?? CREDENTIALS_FAILED_MESSAGE),
        });
      }
    });
  }

  function onGoogle() {
    clearFeedback();
    try {
      sessionStorage.setItem("ma.auth.callbackUrl", resolvedCallbackUrl);
    } catch {
      // ignore
    }
    startTransition(async () => {
      const result = await signInWithGoogleAction({
        callbackUrl: resolvedCallbackUrl,
      });
      if (!result.ok) {
        setError(
          mapAuthErrorForUi("OAuthCallback", availability) ?? {
            kind: "google",
            message:
              "We couldn't complete your Google sign-in. Please try again or use email sign-in.",
          },
        );
      }
    });
  }

  return (
    <div className="space-y-6">
      {error ? (
        <AuthErrorToast
          error={error}
          onDismiss={clearFeedback}
          showRetryGoogle={
            error.kind === "google" && availability.googleConfigured
          }
          showUseEmail={
            error.kind === "google" ||
            error.kind === "configuration" ||
            error.kind === "access_denied" ||
            error.kind === "account_linked"
          }
          onRetryGoogle={onGoogle}
          onUseEmail={focusEmailSignIn}
        />
      ) : null}

      <div className="flex gap-2 rounded-sm border border-stone-300/80 bg-[#faf7f1] p-1">
        <button
          type="button"
          className={`flex-1 rounded-sm px-3 py-2 text-sm transition ${
            mode === "signin"
              ? "bg-stone-900 text-stone-50"
              : "text-stone-700 hover:bg-stone-200/50"
          }`}
          onClick={() => {
            setMode("signin");
            clearFeedback();
          }}
        >
          Sign in
        </button>
        <button
          type="button"
          className={`flex-1 rounded-sm px-3 py-2 text-sm transition ${
            mode === "register"
              ? "bg-stone-900 text-stone-50"
              : "text-stone-700 hover:bg-stone-200/50"
          }`}
          onClick={() => {
            setMode("register");
            clearFeedback();
          }}
        >
          Create account
        </button>
      </div>

      {availability.googleConfigured ? (
        <button
          type="button"
          disabled={pending}
          onClick={onGoogle}
          className="inline-flex w-full items-center justify-center gap-3 rounded-sm border border-stone-400/80 bg-white px-4 py-2.5 text-sm font-medium text-stone-900 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <GoogleIcon />
          Continue with Google
        </button>
      ) : null}

      {availability.googleConfigured &&
      (availability.magicLinkConfigured || mode === "signin") ? (
        <div className="flex items-center gap-3 text-xs tracking-[0.14em] text-stone-500 uppercase">
          <span className="h-px flex-1 bg-stone-300" />
          Or
          <span className="h-px flex-1 bg-stone-300" />
        </div>
      ) : null}

      <div className="space-y-4">
        <label
          className="block space-y-1.5 text-sm font-medium text-stone-800"
          htmlFor={emailInputId}
        >
          Email
          <input
            id={emailInputId}
            ref={emailRef}
            className={inputClass}
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={pending}
          />
        </label>

        {availability.magicLinkConfigured ? (
          <button
            type="button"
            disabled={pending || !email}
            onClick={onMagicLink}
            className="w-full rounded-sm bg-stone-900 px-4 py-2.5 text-sm font-medium text-stone-50 transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Sending…" : "Continue with Magic Link"}
          </button>
        ) : (
          <p className="rounded-sm border border-amber-300/80 bg-amber-50 px-3 py-2 text-sm text-amber-950">
            Email Magic Link is not available in this environment right now. Use
            Google if shown, or try again later.
          </p>
        )}

        {mode === "signin" ? (
          <form
            action={onPassword}
            className="space-y-4 border-t border-stone-300/70 pt-4"
          >
            <p className="text-xs tracking-[0.14em] text-stone-500 uppercase">
              Existing password account
            </p>
            <label className="block space-y-1.5 text-sm font-medium text-stone-800">
              Password
              <input
                className={inputClass}
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={pending}
              />
            </label>
            <button
              type="submit"
              disabled={pending || !email || !password}
              className="w-full rounded-sm border border-stone-400 bg-transparent px-4 py-2.5 text-sm font-medium text-stone-900 transition hover:bg-stone-200/40 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? "Signing in…" : "Sign in with password"}
            </button>
          </form>
        ) : (
          <p className="text-sm text-stone-600">
            New customer accounts are created through Google or Magic Link.
            Password registration is not offered. Staff and admin roles cannot
            be self-assigned.
          </p>
        )}
      </div>

      {message ? (
        <p
          className="rounded-sm border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-950"
          role="status"
        >
          {message}
        </p>
      ) : null}

      <p className="text-center text-sm text-stone-600">
        {mode === "signin" ? (
          <>
            New here?{" "}
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => setMode("register")}
            >
              Create an account
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => setMode("signin")}
            >
              Sign in
            </button>
          </>
        )}
      </p>

      <p className="text-center text-xs text-stone-500">
        <Link href="/" className="underline underline-offset-2">
          Return to storefront
        </Link>
      </p>
    </div>
  );
}
