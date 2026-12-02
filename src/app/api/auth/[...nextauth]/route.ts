import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { handlers } from "@/modules/identity/auth";
import {
  AuthConfigurationError,
  requireAuthSecret,
} from "@/modules/identity/auth-config";
import { redactAuthLogMessage } from "@/modules/identity/auth-error-messages";

function redactForLog(message: string): string {
  return redactAuthLogMessage(message);
}

async function withAuthSecret(
  request: NextRequest,
  run: (request: NextRequest) => Promise<Response>,
): Promise<Response> {
  try {
    requireAuthSecret();
  } catch (error: unknown) {
    const message =
      error instanceof AuthConfigurationError
        ? error.message
        : "Authentication is not configured.";
    // Prefer HTML-friendly redirect to login for browser navigations.
    const accept = request.headers.get("accept") ?? "";
    if (accept.includes("text/html")) {
      const login = new URL("/auth/login", request.nextUrl.origin);
      login.searchParams.set("error", "Configuration");
      const callbackUrl =
        request.nextUrl.searchParams.get("callbackUrl") ??
        request.cookies.get("authjs.callback-url")?.value ??
        request.cookies.get("__Secure-authjs.callback-url")?.value;
      if (callbackUrl && callbackUrl.startsWith("/")) {
        login.searchParams.set("callbackUrl", callbackUrl);
      }
      // Operator-facing diagnosis only — never include secrets in the response.
      console.error(
        "[auth] AUTH_SECRET missing; refusing Auth.js request.",
        redactForLog(message),
      );
      return NextResponse.redirect(login);
    }
    return NextResponse.json(
      { error: message },
      {
        status: 503,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }

  return run(request);
}

export async function GET(request: NextRequest) {
  return withAuthSecret(request, (req) => handlers.GET(req));
}

export async function POST(request: NextRequest) {
  return withAuthSecret(request, (req) => handlers.POST(req));
}
