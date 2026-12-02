import { NextResponse, type NextRequest } from "next/server";

/**
 * Forwards the request pathname to Admin server components so shell guards
 * can preserve deep-link callbackUrls (e.g. /admin/appointments) for MFA.
 */
export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  response.headers.set("x-ma-pathname", request.nextUrl.pathname);
  return response;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
