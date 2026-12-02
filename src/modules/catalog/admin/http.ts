import { NextResponse } from "next/server";
import type { PrismaClient } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/db";
import { isAllowedAdminCatalogOrigin } from "@/modules/catalog/admin/allowed-origins";
import { authorizeCatalogAdmin } from "@/modules/catalog/admin/authorize-catalog-admin";
import {
  catalogAdminOk,
  mapCatalogAdminError,
  type CatalogAdminResult,
} from "@/modules/catalog/admin/result";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import {
  AuthorizationError,
  type SessionClaims,
} from "@/modules/identity/rbac/authorize";
import { invalidateStorefrontCatalogCache } from "@/modules/storefront/cache";

const PRIVATE_NO_STORE = "private, no-store";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function jsonCatalogAdminResult<T>(
  result: CatalogAdminResult<T>,
): NextResponse {
  const headers = { "Cache-Control": PRIVATE_NO_STORE };
  if (result.ok) {
    return NextResponse.json(result, { headers });
  }
  return NextResponse.json(
    { ok: false, error: result.error, code: result.code },
    { status: result.httpStatus, headers },
  );
}

function assertMutationOrigin(request: Request): void {
  const method = request.method.toUpperCase();
  if (SAFE_METHODS.has(method)) {
    return;
  }

  const origin = request.headers.get("origin");
  if (!isAllowedAdminCatalogOrigin(origin)) {
    throw new AuthorizationError("Invalid request origin.");
  }
}

/**
 * Shared App Router handler wrapper: authenticate, authorize, run operation.
 * Cookie-authenticated mutations require an allowlisted Origin.
 */
export async function handleCatalogAdminRequest<T>(
  request: Request,
  run: (prisma: PrismaClient, claims: SessionClaims) => Promise<T>,
): Promise<NextResponse> {
  try {
    assertMutationOrigin(request);
    const prisma = getPrismaClient();
    const session = await auth();
    const claims = sessionClaimsFromAuthSession(session);
    if (!claims.sub) {
      throw new AuthorizationError("Authentication required.");
    }
    await authorizeCatalogAdmin(prisma, claims);
    const data = await run(prisma, claims);
    if (!SAFE_METHODS.has(request.method.toUpperCase())) {
      invalidateStorefrontCatalogCache();
    }
    return jsonCatalogAdminResult(catalogAdminOk(data));
  } catch (error: unknown) {
    return jsonCatalogAdminResult(mapCatalogAdminError(error));
  }
}
