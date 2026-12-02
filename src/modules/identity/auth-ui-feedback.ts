import type { AuthUiErrorKind } from "@/modules/identity/auth-error-messages";

/**
 * Auth errors that require in-form recovery actions (Retry Google / Use email).
 * These stay on AuthErrorToast and must not also fire a global toast.
 */
export function authErrorNeedsRecoveryActions(kind: AuthUiErrorKind): boolean {
  return (
    kind === "google" ||
    kind === "configuration" ||
    kind === "access_denied" ||
    kind === "account_linked"
  );
}
