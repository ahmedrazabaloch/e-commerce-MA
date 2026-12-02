import { adminSetRelatedProducts } from "@/modules/catalog/admin/operations";
import { handleCatalogAdminRequest } from "@/modules/catalog/admin/http";

type RouteContext = { params: Promise<{ productId: string }> };

export async function PUT(request: Request, context: RouteContext) {
  const { productId } = await context.params;
  const body: unknown = await request.json().catch(() => null);
  const payload =
    body && typeof body === "object" && !Array.isArray(body)
      ? { ...(body as Record<string, unknown>), productId }
      : { productId };

  return handleCatalogAdminRequest(request, (prisma, claims) =>
    adminSetRelatedProducts(prisma, claims, payload),
  );
}
