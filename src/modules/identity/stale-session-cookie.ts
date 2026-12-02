import { getToken } from "next-auth/jwt";

export type StaleSessionCookieCleanup = {
  secureCookie: boolean;
  cookieNamesToClear: string[];
  cleanedCookieHeader: string | null;
};

type CookieEntry = {
  name: string;
  value: string;
};

const QUIET_LOGGER = {
  error() {},
  warn() {},
  debug() {},
};

export function resolveUseSecureSessionCookie(input: {
  requestProtocol: string;
  forwardedProto: string | null;
  authUrl?: string;
}): boolean {
  const configuredUrl = input.authUrl?.trim();
  if (configuredUrl) {
    try {
      return new URL(configuredUrl).protocol === "https:";
    } catch {
      // Fall back to request protocol checks if AUTH_URL is malformed.
    }
  }

  const forwarded = input.forwardedProto?.split(",")[0]?.trim().toLowerCase();
  if (forwarded === "https") return true;
  if (forwarded === "http") return false;
  return input.requestProtocol === "https:";
}

export function stripCookiesFromHeader(
  rawCookieHeader: string | null,
  namesToRemove: ReadonlySet<string>,
): string | null {
  if (!rawCookieHeader || namesToRemove.size === 0) {
    return rawCookieHeader;
  }

  const kept = rawCookieHeader
    .split(";")
    .map((segment) => segment.trim())
    .filter((segment) => {
      if (!segment) return false;
      const eqIndex = segment.indexOf("=");
      const name = eqIndex === -1 ? segment : segment.slice(0, eqIndex).trim();
      return !namesToRemove.has(name);
    });

  return kept.length > 0 ? kept.join("; ") : null;
}

/**
 * Checks whether the incoming request carries an Auth.js session cookie that fails
 * decryption/verification under `AUTH_SECRET`.
 *
 * - Never touches requests without a session cookie.
 * - Never modifies valid sessions (including chunked tokens).
 * - Fails closed without clearing cookies if `AUTH_SECRET` is missing.
 */
export async function resolveInvalidSessionCookieCleanup(input: {
  headers: Headers;
  cookies: readonly CookieEntry[];
  requestProtocol: string;
  authSecret?: string;
  authUrl?: string;
}): Promise<StaleSessionCookieCleanup | null> {
  const secret = input.authSecret?.trim();
  if (!secret) {
    return null;
  }

  const secureCookie = resolveUseSecureSessionCookie({
    requestProtocol: input.requestProtocol,
    forwardedProto: input.headers.get("x-forwarded-proto"),
    authUrl: input.authUrl,
  });

  const baseCookieName = secureCookie
    ? "__Secure-authjs.session-token"
    : "authjs.session-token";

  const matchingNames = input.cookies
    .map((cookie) => cookie.name)
    .filter(
      (name) => name === baseCookieName || name.startsWith(`${baseCookieName}.`),
    );

  if (matchingNames.length === 0) {
    return null;
  }

  const token = await getToken({
    req: { headers: input.headers },
    secret,
    secureCookie,
    cookieName: baseCookieName,
    salt: baseCookieName,
    logger: QUIET_LOGGER,
  });

  if (token !== null) {
    return null;
  }

  const removalSet = new Set(matchingNames);
  const cleanedCookieHeader = stripCookiesFromHeader(
    input.headers.get("cookie"),
    removalSet,
  );

  return {
    secureCookie,
    cookieNamesToClear: matchingNames,
    cleanedCookieHeader,
  };
}
