"use client";

import { useEffect } from "react";
import type { AuthUiError } from "@/modules/identity/auth-error-messages";

/**
 * Inline auth notification (toast-style). Shows safe copy only.
 * Parent is responsible for clearing the URL error param after mount.
 */
export function AuthErrorToast({
  error,
  onDismiss,
  onRetryGoogle,
  onUseEmail,
  showRetryGoogle,
  showUseEmail,
}: {
  error: AuthUiError;
  onDismiss: () => void;
  onRetryGoogle?: () => void;
  onUseEmail?: () => void;
  showRetryGoogle?: boolean;
  showUseEmail?: boolean;
}) {
  useEffect(() => {
    const node = document.getElementById("auth-error-toast");
    node?.focus();
  }, [error.message]);

  return (
    <div
      id="auth-error-toast"
      role="alert"
      tabIndex={-1}
      className="rounded-sm border border-rose-300 bg-rose-50 px-3 py-3 text-sm text-rose-950 shadow-sm outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="leading-relaxed">{error.message}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-xs tracking-wide text-rose-800 underline underline-offset-2"
        >
          Dismiss
        </button>
      </div>
      {(showRetryGoogle || showUseEmail) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {showRetryGoogle && onRetryGoogle ? (
            <button
              type="button"
              onClick={onRetryGoogle}
              className="rounded-sm bg-stone-900 px-3 py-1.5 text-xs font-medium text-stone-50 hover:bg-stone-800"
            >
              Retry Google
            </button>
          ) : null}
          {showUseEmail && onUseEmail ? (
            <button
              type="button"
              onClick={onUseEmail}
              className="rounded-sm border border-stone-400 bg-white px-3 py-1.5 text-xs font-medium text-stone-900 hover:bg-stone-100"
            >
              Use email sign-in
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
