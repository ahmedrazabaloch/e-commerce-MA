import {
  adminCreateFabricCode,
  adminListFabricCodes,
} from "@/modules/catalog/admin/operations";
import { handleCatalogAdminRequest } from "@/modules/catalog/admin/http";

export async function GET(request: Request) {
  const includeInactive =
    new URL(request.url).searchParams.get("includeInactive") === "true";
  return handleCatalogAdminRequest(request, (prisma, claims) =>
    adminListFabricCodes(prisma, claims, { includeInactive }),
  );
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  return handleCatalogAdminRequest(request, (prisma, claims) =>
    adminCreateFabricCode(prisma, claims, body),
  );
}
