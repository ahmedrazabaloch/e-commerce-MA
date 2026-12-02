import { describe, expect, it } from "vitest";
import type { Session } from "next-auth";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";

describe("sessionClaimsFromAuthSession", () => {
  it("returns empty claims when session is missing", () => {
    expect(sessionClaimsFromAuthSession(null)).toEqual({});
  });

  it("maps Auth.js session fields without trusting client role claims", () => {
    const session = {
      user: { id: "user-1", email: "staff@example.com" },
      sid: "session-control-1",
      typ: "session",
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as Session;

    expect(sessionClaimsFromAuthSession(session)).toEqual({
      sub: "user-1",
      sid: "session-control-1",
      typ: "session",
      challengeId: undefined,
    });
  });

  it("preserves MFA-pending typ and challengeId for server rejection", () => {
    const session = {
      user: { id: "user-2" },
      typ: MFA_PENDING_TYP,
      challengeId: "challenge-9",
      expires: new Date(Date.now() + 60_000).toISOString(),
    } as Session;

    expect(sessionClaimsFromAuthSession(session)).toEqual({
      sub: "user-2",
      sid: undefined,
      typ: MFA_PENDING_TYP,
      challengeId: "challenge-9",
    });
  });
});
