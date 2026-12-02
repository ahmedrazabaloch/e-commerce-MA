import { z } from "zod";
import {
  adminCreateProduct,
  adminListProducts,
} from "@/modules/catalog/admin/operations";
import { handleCatalogAdminRequest } from "@/modules/catalog/admin/http";
import type { AdminProductListFilter } from "@/modules/catalog/types";
import { CatalogDomainError } from "@/modules/catalog/errors";

const statusSchema = z.enum(["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"]);

export async function GET(request: Request) {
  const url = new URL(request.url);
  const statusParam = url.searchParams.get("status");
  let status: AdminProductListFilter["status"];

  if (statusParam) {
    const parts = statusParam.split(",").map((part) => part.trim());
    const parsed = z.array(statusSchema).min(1).safeParse(parts);
    if (!parsed.success) {
      return handleCatalogAdminRequest(request, async () => {
        throw new CatalogDomainError(
          "VALIDATION",
          "status must be one or more of DRAFT, PUBLISHED, UNPUBLISHED, ARCHIVED.",
        );
      });
    }
    status = parsed.data;
  }

  const filter: AdminProductListFilter = {
    categoryId: url.searchParams.get("categoryId") ?? undefined,
    fabricCodeId: url.searchParams.get("fabricCodeId") ?? undefined,
    search: url.searchParams.get("search") ?? undefined,
    includeArchived: url.searchParams.get("includeArchived") === "true",
    take: url.searchParams.get("take")
      ? Number(url.searchParams.get("take"))
      : undefined,
    skip: url.searchParams.get("skip")
      ? Number(url.searchParams.get("skip"))
      : undefined,
    status,
  };

  return handleCatalogAdminRequest(request, (prisma, claims) =>
    adminListProducts(prisma, claims, filter),
  );
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  return handleCatalogAdminRequest(request, (prisma, claims) =>
    adminCreateProduct(prisma, claims, body),
  );
}
