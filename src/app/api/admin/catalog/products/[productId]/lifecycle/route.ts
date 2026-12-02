import {
  adminArchiveProduct,
  adminPublishProduct,
  adminRestoreProduct,
  adminUnpublishProduct,
} from "@/modules/catalog/admin/operations";
import { handleCatalogAdminRequest } from "@/modules/catalog/admin/http";
import { CatalogDomainError } from "@/modules/catalog/errors";

type RouteContext = { params: Promise<{ productId: string }> };

const ACTIONS = ["publish", "unpublish", "archive", "restore"] as const;
type LifecycleAction = (typeof ACTIONS)[number];

export async function POST(request: Request, context: RouteContext) {
  const { productId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const action =
    body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    "action" in body &&
    typeof (body as { action: unknown }).action === "string"
      ? ((body as { action: string }).action as LifecycleAction)
      : null;

  if (!action || !ACTIONS.includes(action)) {
    return handleCatalogAdminRequest(request, async () => {
      throw new CatalogDomainError(
        "VALIDATION",
        "action must be publish, unpublish, archive, or restore.",
      );
    });
  }

  return handleCatalogAdminRequest(request, (prisma, claims) => {
    switch (action) {
      case "publish":
        return adminPublishProduct(prisma, claims, productId);
      case "unpublish":
        return adminUnpublishProduct(prisma, claims, productId);
      case "archive":
        return adminArchiveProduct(prisma, claims, productId);
      case "restore":
        return adminRestoreProduct(prisma, claims, productId);
      default: {
        const _exhaustive: never = action;
        throw new CatalogDomainError(
          "VALIDATION",
          `Unsupported lifecycle action: ${_exhaustive}`,
        );
      }
    }
  });
}
