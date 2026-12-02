import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { authorizeHomepageAdmin } from "@/modules/storefront/hero/authorize-homepage-admin";
import { HeroDomainError } from "@/modules/storefront/hero/errors";
import {
  parseHeroImageSlot,
  parseHeroImageVariant,
  serveHeroImageResponse,
} from "@/modules/storefront/hero/serve";

type RouteContext = {
  params: Promise<{
    slideId: string;
    slot: string;
    variant: string;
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
  if (error instanceof HeroDomainError) {
    const httpStatus =
      error.code === "NOT_FOUND"
        ? 404
        : error.code === "VALIDATION" || error.code === "INVALID_TRANSITION"
          ? 400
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
 * Staff-only hero image preview including original.
 * Enforces admin.homepage.manage independently of the Admin UI.
 */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const {
      slideId,
      slot: rawSlot,
      variant: rawVariant,
    } = await context.params;
    const slot = parseHeroImageSlot(rawSlot);
    const variant = parseHeroImageVariant(rawVariant);
    if (!slot || !variant) {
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

    return await serveHeroImageResponse(prisma, {
      slideId,
      slot,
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
