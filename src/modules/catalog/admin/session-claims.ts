import type { Session } from "next-auth";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";

/**
 * Maps an Auth.js session to authorization claims.
 * Never trusts client-supplied identity fields beyond the server session object.
 */
export function sessionClaimsFromAuthSession(
  session: Session | null,
): SessionClaims {
  if (!session?.user?.id) {
    return {};
  }

  return {
    sub: session.user.id,
    sid: session.sid,
    typ: session.typ,
    challengeId: session.challengeId,
  };
}
