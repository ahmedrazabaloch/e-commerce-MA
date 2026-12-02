import type { Session } from "next-auth";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";

/**
 * Minimal storefront chrome state derived from a server-resolved Auth.js session.
 * Never includes tokens, JWTs, or privilege grants — Admin link is UX-only.
 */
export type StorefrontAuthViewer = {
  authenticated: boolean;
  /** True only for fully elevated staff sessions (not MFA-pending). */
  showAdminLink: boolean;
  /** Server session display name; never client-supplied. */
  displayName: string | null;
};

function resolveDisplayName(
  session: Session | null | undefined,
): string | null {
  const raw = session?.user?.name;
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function resolveStorefrontAuthViewer(
  session: Session | null | undefined,
): StorefrontAuthViewer {
  const authenticated = Boolean(session?.user?.id);
  if (!authenticated) {
    return {
      authenticated: false,
      showAdminLink: false,
      displayName: null,
    };
  }

  const displayName = resolveDisplayName(session);

  // MFA-pending staff remain authenticated for Sign out / My Account UX,
  // but must not see an Admin destination until MFA completes.
  if (session?.typ === MFA_PENDING_TYP) {
    return { authenticated: true, showAdminLink: false, displayName };
  }

  const showAdminLink = session?.kind === "STAFF" && session.typ === "session";

  return { authenticated: true, showAdminLink, displayName };
}
