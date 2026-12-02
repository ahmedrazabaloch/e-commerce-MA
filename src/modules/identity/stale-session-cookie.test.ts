import { encode } from "next-auth/jwt";
import { describe, expect, it } from "vitest";
import {
  resolveInvalidSessionCookieCleanup,
  resolveUseSecureSessionCookie,
  stripCookiesFromHeader,
} from "@/modules/identity/stale-session-cookie";

const SECRET_A = "unit-test-auth-secret-a-32-chars-minimum";
const SECRET_B = "unit-test-auth-secret-b-32-chars-minimum";

describe("stale Auth.js session cookie cleanup", () => {
  it("keeps valid session JWT cookies intact", async () => {
    const jwt = await encode({
      token: { sub: "user_1", typ: "session", kind: "CUSTOMER" },
      secret: SECRET_A,
      salt: "authjs.session-token",
    });

    const headers = new Headers({
      cookie: `authjs.session-token=${jwt}; other=keep`,
    });

    const cleanup = await resolveInvalidSessionCookieCleanup({
      headers,
      cookies: [
        { name: "authjs.session-token", value: jwt },
        { name: "other", value: "keep" },
      ],
      requestProtocol: "http:",
      authSecret: SECRET_A,
    });

    expect(cleanup).toBeNull();
  });

  it("keeps valid chunked session JWT cookies intact", async () => {
    const largeValue = "x".repeat(4500);
    const jwt = await encode({
      token: { sub: "user_chunk", note: largeValue },
      secret: SECRET_A,
      salt: "authjs.session-token",
    });

    const mid = Math.ceil(jwt.length / 2);
    const chunk0 = jwt.slice(0, mid);
    const chunk1 = jwt.slice(mid);

    const headers = new Headers({
      cookie: `authjs.session-token.0=${chunk0}; authjs.session-token.1=${chunk1}`,
    });

    const cleanup = await resolveInvalidSessionCookieCleanup({
      headers,
      cookies: [
        { name: "authjs.session-token.0", value: chunk0 },
        { name: "authjs.session-token.1", value: chunk1 },
      ],
      requestProtocol: "http:",
      authSecret: SECRET_A,
    });

    expect(cleanup).toBeNull();
  });

  it("identifies stale or corrupted HTTP session cookies for cleanup while preserving other cookies", async () => {
    const foreignJwt = await encode({
      token: { sub: "user_old" },
      secret: SECRET_B,
      salt: "authjs.session-token",
    });

    const headers = new Headers({
      cookie: `authjs.csrf-token=csrf123; authjs.session-token=${foreignJwt}; prefs=pkr`,
    });

    const cleanup = await resolveInvalidSessionCookieCleanup({
      headers,
      cookies: [
        { name: "authjs.csrf-token", value: "csrf123" },
        { name: "authjs.session-token", value: foreignJwt },
        { name: "prefs", value: "pkr" },
      ],
      requestProtocol: "http:",
      authSecret: SECRET_A,
    });

    expect(cleanup).toEqual({
      secureCookie: false,
      cookieNamesToClear: ["authjs.session-token"],
      cleanedCookieHeader: "authjs.csrf-token=csrf123; prefs=pkr",
    });
  });

  it("uses __Secure- cookie name when HTTPS is configured and skips when AUTH_SECRET is unset", async () => {
    expect(
      resolveUseSecureSessionCookie({
        requestProtocol: "http:",
        forwardedProto: "https",
      }),
    ).toBe(true);
    expect(
      resolveUseSecureSessionCookie({
        requestProtocol: "https:",
        forwardedProto: null,
        authUrl: "http://localhost:3000",
      }),
    ).toBe(false);

    const headers = new Headers({
      cookie: "__Secure-authjs.session-token=corrupted",
      "x-forwarded-proto": "https",
    });

    expect(
      await resolveInvalidSessionCookieCleanup({
        headers,
        cookies: [{ name: "__Secure-authjs.session-token", value: "corrupted" }],
        requestProtocol: "https:",
        authSecret: undefined,
      }),
    ).toBeNull();

    const cleanup = await resolveInvalidSessionCookieCleanup({
      headers,
      cookies: [{ name: "__Secure-authjs.session-token", value: "corrupted" }],
      requestProtocol: "https:",
      authSecret: SECRET_A,
    });

    expect(cleanup).toEqual({
      secureCookie: true,
      cookieNamesToClear: ["__Secure-authjs.session-token"],
      cleanedCookieHeader: null,
    });
    expect(stripCookiesFromHeader("a=1; b=2", new Set(["a"]))).toBe("b=2");
  });
});
