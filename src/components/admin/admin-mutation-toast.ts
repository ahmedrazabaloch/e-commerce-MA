"use client";

import { toast } from "@/components/notifications/toast";

/**
 * Narrow result shape shared by CatalogAdminResult failures/success checks.
 * Does not redefine domain contracts — callers pass through existing results.
 */
export type AdminMutationFailureLike = {
  ok: false;
  error: string;
  code?: string;
};

/**
 * Confirmed success only — callers must gate on `result.ok === true` first.
 */
export function notifyAdminMutationSuccess(
  message: string,
  options?: { id: string },
): void {
  toast.success(message, { id: options?.id });
}

/**
 * Safe warning for confirmed mutations with non-fatal follow-up issues
 * (e.g. customer notification email skipped/failed after status commit).
 * Callers must pass a user-facing message only — never raw SMTP details.
 */
export function notifyAdminMutationWarning(
  message: string,
  options?: { id: string },
): void {
  toast.warning(message, { id: options?.id });
}

/**
 * Safe failure feedback from typed Server Action results.
 * RATE_LIMITED → warning; all other expected failures → error.
 */
export function notifyAdminMutationFailure(
  result: AdminMutationFailureLike,
  options?: { id: string },
): void {
  const id = options?.id ?? `admin-mutation-${result.code ?? "error"}`;
  if (result.code === "RATE_LIMITED") {
    toast.warning(result.error, { id });
    return;
  }
  toast.error(result.error, { id });
}
