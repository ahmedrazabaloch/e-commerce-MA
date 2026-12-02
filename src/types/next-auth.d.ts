import type { DefaultSession } from "next-auth";
import type { MFA_PENDING_TYP } from "@/modules/identity/constants";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
    };
    sid?: string;
    typ?: typeof MFA_PENDING_TYP | "session";
    challengeId?: string;
    kind?: "CUSTOMER" | "STAFF";
  }

  interface User {
    id: string;
    /** Set only by the server-side mfa-upgrade credentials authorize path. */
    staffSessionId?: string;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    sid?: string;
    typ?: typeof MFA_PENDING_TYP | "session";
    challengeId?: string;
    kind?: "CUSTOMER" | "STAFF";
  }
}
