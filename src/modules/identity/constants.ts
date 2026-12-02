/** Magic Link / Auth.js email verification token lifetime. */
export const MAGIC_LINK_MAX_AGE_SECONDS = 15 * 60;

/** Staff MFA-pending challenge lifetime. */
export const MFA_CHALLENGE_MAX_AGE_MS = 10 * 60 * 1000;

/** Customer AuthSessionControl absolute lifetime. */
export const CUSTOMER_SESSION_ABSOLUTE_MS = 30 * 24 * 60 * 60 * 1000;

/** Staff AuthSessionControl absolute lifetime. */
export const STAFF_SESSION_ABSOLUTE_MS = 8 * 60 * 60 * 1000;

/** Staff idle timeout (inactivity). */
export const STAFF_SESSION_IDLE_MS = 30 * 60 * 1000;

/** Password-reset / staff-invite token lifetime. */
export const APP_TOKEN_MAX_AGE_MS = 60 * 60 * 1000;

export const BOOTSTRAP_STATE_ID = "super_admin_bootstrap";

export const ROLE_SUPER_ADMIN = "SUPER_ADMIN";
export const ROLE_STAFF = "STAFF";
export const ROLE_CUSTOMER = "CUSTOMER";

export const MFA_PENDING_TYP = "mfa_pending" as const;
