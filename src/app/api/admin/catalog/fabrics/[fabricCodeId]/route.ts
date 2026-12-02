import {
  adminActivateFabricCode,
  adminDeactivateFabricCode,
  adminGetFabricCode,
  adminUpdateFabricCode,
} from "@/modules/catalog/admin/operations";
import { handleCatalogAdminRequest } from "@/modules/catalog/admin/http";
import { CatalogDomainError } from "@/modules/catalog/errors";

type RouteContext = { params: Promise<{ fabricCodeId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { fabricCodeId } = await context.params;
  return handleCatalogAdminRequest(request, (prisma, claims) =>
    adminGetFabricCode(prisma, claims, fabricCodeId),
  );
}

export async function PATCH(request: Request, context: RouteContext) {
  const { fabricCodeId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const payload =
    body && typeof body === "object" && !Array.isArray(body)
      ? { ...(body as Record<string, unknown>), fabricCodeId }
      : { fabricCodeId };

  return handleCatalogAdminRequest(request, (prisma, claims) =>
    adminUpdateFabricCode(prisma, claims, payload),
  );
}

export async function POST(request: Request, context: RouteContext) {
  const { fabricCodeId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const action =
    body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    typeof (body as { action?: unknown }).action === "string"
      ? (body as { action: string }).action
      : null;

  return handleCatalogAdminRequest(request, (prisma, claims) => {
    if (action === "activate") {
      return adminActivateFabricCode(prisma, claims, fabricCodeId);
    }
    if (action === "deactivate") {
      return adminDeactivateFabricCode(prisma, claims, fabricCodeId);
    }
    throw new CatalogDomainError(
      "VALIDATION",
      "action must be activate or deactivate.",
    );
  });
}
