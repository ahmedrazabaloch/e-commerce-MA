import { NextResponse } from "next/server";
import { getPrismaClient } from "@/lib/db";
import { authorizeCatalogAdmin } from "@/modules/catalog/admin/authorize-catalog-admin";
import { mapCatalogAdminError } from "@/modules/catalog/admin/result";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import {
  parseImageVariant,
  serveProductImageResponse,
} from "@/modules/catalog/media/serve";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";

type RouteContext = {
  params: Promise<{
    productId: string;
    imageId: string;
    variant: string;
  }>;
};

/**
 * Staff-only image preview including original.
 * Enforces admin.catalog.manage independently of the Admin UI.
 */
export async function GET(_request: Request, context: RouteContext) {
  try {
    const { productId, imageId, variant: rawVariant } = await context.params;
    const variant = parseImageVariant(rawVariant);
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
    await authorizeCatalogAdmin(prisma, claims);

    return await serveProductImageResponse(prisma, {
      productId,
      imageId,
      variant,
      allowPrivate: true,
      cacheControl: "private, no-store",
    });
  } catch (error: unknown) {
    const mapped = mapCatalogAdminError(error);
    return NextResponse.json(
      { ok: false, error: mapped.error, code: mapped.code },
      {
        status: mapped.httpStatus,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }
}
