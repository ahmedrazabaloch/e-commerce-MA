import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";
import { ReelDomainError } from "@/modules/storefront/reels/errors";
import { serveHomepageReelResponse } from "@/modules/storefront/reels/serve";

type RouteContext = {
  params: Promise<{
    reelId: string;
  }>;
};

function mapAdminError(error: unknown): {
  error: string;
  code: string;
  httpStatus: number;
} {
  if (error instanceof AuthorizationError) {
    return { error: error.message, code: "UNAUTHORIZED", httpStatus: 401 };
  }
  if (error instanceof ReelDomainError) {
    const httpStatus =
      error.code === "NOT_FOUND"
        ? 404
        : error.code === "VALIDATION" || error.code === "LIMIT"
          ? 400
          : error.code === "CONFLICT"
            ? 409
            : 400;
    return { error: error.message, code: error.code, httpStatus };
  }
  return {
    error: "Unable to serve video.",
    code: "INTERNAL",
    httpStatus: 500,
  };
}

/**
 * Staff-only reel preview including disabled clips.
 * Enforces admin.homepage.manage independently of the Admin UI.
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const { reelId } = await context.params;
    const prisma = getPrismaClient();
    const session = await auth();
    const claims = sessionClaimsFromAuthSession(session);
    if (!claims.sub) {
      throw new AuthorizationError("Authentication required.");
    }
    await authorizeHomepageAdmin(prisma, claims);

    return await serveHomepageReelResponse(prisma, {
      reelId,
      allowPrivate: true,
      cacheControl: "private, no-store",
      rangeHeader: request.headers.get("range"),
    });
  } catch (error: unknown) {
    const mapped = mapAdminError(error);
    return NextResponse.json(
      { ok: false, error: mapped.error, code: mapped.code },
      {
        status: mapped.httpStatus,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }
}
