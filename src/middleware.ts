import { NextResponse, type NextRequest } from "next/server";
import { resolveInvalidSessionCookieCleanup } from "@/modules/identity/stale-session-cookie";

/**
 * - Storefront & page navigations: clears stale/unverifiable Auth.js session
 *   cookies safely when present so RSC `auth()` self-heals without suppressing validation.
 * - Admin: forwards pathname so shell guards preserve deep-link MFA callbacks.
 * - Newsletter unsubscribe: token-bearing pages get no-referrer + no-store.
 */
export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  let cleanup = null;
  if (request.method === "GET" && !pathname.startsWith("/api/")) {
    cleanup = await resolveInvalidSessionCookieCleanup({
      headers: request.headers,
      cookies: request.cookies.getAll(),
      requestProtocol: request.nextUrl.protocol,
      authSecret: process.env.AUTH_SECRET,
      authUrl: process.env.AUTH_URL,
    });
  }

  let response: NextResponse;
  if (cleanup) {
    const requestHeaders = new Headers(request.headers);
    if (cleanup.cleanedCookieHeader) {
      requestHeaders.set("cookie", cleanup.cleanedCookieHeader);
    } else {
      requestHeaders.delete("cookie");
    }
    response = NextResponse.next({
      request: { headers: requestHeaders },
    });
    for (const cookieName of cleanup.cookieNamesToClear) {
      response.cookies.set(cookieName, "", {
        maxAge: 0,
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: cleanup.secureCookie,
      });
    }
  } else {
    response = NextResponse.next();
  }

  if (pathname.startsWith("/admin")) {
    response.headers.set("x-ma-pathname", pathname);
  }

  if (pathname === "/newsletter/unsubscribe") {
    response.headers.set("Referrer-Policy", "no-referrer");
    response.headers.set("Cache-Control", "no-store, private");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico$|.*\\.(?:webp|avif|png|jpg|jpeg|svg|mp4|css|js|map)$).*)",
  ],
};
