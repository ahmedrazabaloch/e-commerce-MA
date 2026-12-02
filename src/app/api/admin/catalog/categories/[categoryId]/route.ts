import {
  adminActivateCategory,
  adminDeactivateCategory,
  adminGetCategory,
  adminUpdateCategory,
} from "@/modules/catalog/admin/operations";
import { handleCatalogAdminRequest } from "@/modules/catalog/admin/http";
import { CatalogDomainError } from "@/modules/catalog/errors";

type RouteContext = { params: Promise<{ categoryId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { categoryId } = await context.params;
  return handleCatalogAdminRequest(request, (prisma, claims) =>
    adminGetCategory(prisma, claims, categoryId),
  );
}

export async function PATCH(request: Request, context: RouteContext) {
  const { categoryId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const payload =
    body && typeof body === "object" && !Array.isArray(body)
      ? { ...(body as Record<string, unknown>), categoryId }
      : { categoryId };

  return handleCatalogAdminRequest(request, (prisma, claims) =>
    adminUpdateCategory(prisma, claims, payload),
  );
}

export async function POST(request: Request, context: RouteContext) {
  const { categoryId } = await context.params;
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
      return adminActivateCategory(prisma, claims, categoryId);
    }
    if (action === "deactivate") {
      return adminDeactivateCategory(prisma, claims, categoryId);
    }
    throw new CatalogDomainError(
      "VALIDATION",
      "action must be activate or deactivate.",
    );
  });
}
