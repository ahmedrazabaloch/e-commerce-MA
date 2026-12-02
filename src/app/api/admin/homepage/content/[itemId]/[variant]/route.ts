import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";
import { HomepageContentDomainError } from "@/modules/storefront/homepage-content/errors";
import {
  parseHomepageContentImageVariant,
  serveHomepageContentImageResponse,
} from "@/modules/storefront/homepage-content/serve";

type RouteContext = {
  params: Promise<{
    itemId: string;
    variant: string;
  }>;
};

function mapAdminError(error: unknown): {
  error: string;
  code: string;
  httpStatus: number;
} {
  if (error instanceof AuthorizationError) {
    const unauthorized =
      /authentication required|mfa challenge|session|revoked|expired|idle/i.test(
        error.message,
      );
    return {
      error: error.message,
      code: unauthorized ? "UNAUTHORIZED" : "FORBIDDEN",
      httpStatus: unauthorized ? 401 : 403,
    };
  }
  if (error instanceof HomepageContentDomainError) {
    const httpStatus =
      error.code === "NOT_FOUND"
        ? 404
        : error.code === "CONFLICT"
          ? 409
          : 400;
    return { error: error.message, code: error.code, httpStatus };
  }
  return {
    error: "Unable to serve image.",
    code: "INTERNAL",
    httpStatus: 500,
  };
}

/**
 * Staff-only homepage content image preview including originals and disabled items.
 * Enforces admin.homepage.manage independently of the Admin UI.
 */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const { itemId, variant: rawVariant } = await context.params;
    const variant = parseHomepageContentImageVariant(rawVariant);
    if (!variant) {
      return NextResponse.json(
        { ok: false, error: "Unknown image variant.", code: "NOT_FOUND" },
        { status: 404, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const prisma = getPrismaClient();
    const session = await auth();
    const claims = sessionClaimsFromAuthSession(session);
    if (!claims.sub) {
      throw new AuthorizationError("Authentication required.");
    }
    await authorizeHomepageAdmin(prisma, claims);

    return await serveHomepageContentImageResponse(prisma, {
      itemId,
      variant,
      allowPrivate: true,
      cacheControl: "private, no-store",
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
