import { redirect } from "next/navigation";
import {
  ADMIN_ACCESS_RESTRICTED_PATH,
  buildStaffAccessDeniedLoginPath,
  buildStaffSessionExpiredLoginPath,
} from "@/modules/identity/auth-redirect";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { SessionControlError } from "@/modules/identity/session/session-control";

/**
 * Shell-level failure handling (admin.access).
 * Case A: authorization/profile/MFA/role failures → non-looping access-denied recovery.
 * Case C: session-control failures → session-expired recovery.
 * Never redirects back to an /admin callback.
 */
export function redirectForAdminShellAccessFailure(error: unknown): never {
  if (error instanceof SessionControlError) {
    redirect(buildStaffSessionExpiredLoginPath());
  }
  if (error instanceof AuthorizationError) {
    redirect(buildStaffAccessDeniedLoginPath());
  }
  throw error;
}

/**
 * Section-level failure handling (catalog/homepage/newsletter/…).
 * Case B: missing section permission with an otherwise valid staff session →
 * in-admin restricted page (shell already authorized by layout).
 * Case C: session-control failures → session-expired recovery.
 * Other authorization failures → shell-style access-denied recovery.
 */
export function redirectForAdminSectionAccessFailure(error: unknown): never {
  if (error instanceof SessionControlError) {
    redirect(buildStaffSessionExpiredLoginPath());
  }
  if (error instanceof AuthorizationError) {
    if (error.code === "PERMISSION_DENIED") {
      redirect(ADMIN_ACCESS_RESTRICTED_PATH);
    }
    redirect(buildStaffAccessDeniedLoginPath());
  }
  throw error;
}
