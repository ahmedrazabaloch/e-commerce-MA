import type { PrismaClient } from "@/generated/prisma/client";
import {
  authorizeCatalogAdmin,
  omitClientActorFields,
} from "@/modules/catalog/admin/authorize-catalog-admin";
import {
  archiveProduct,
  publishProduct,
  restoreProduct,
  unpublishProduct,
} from "@/modules/catalog/products/product-lifecycle";
import {
  createProduct,
  getProductByIdForAdmin,
  listProductsForAdmin,
  setRelatedProducts,
  updateProduct,
} from "@/modules/catalog/products/product-service";
import {
  activateCategory,
  createCategory,
  deactivateCategory,
  getCategoryById,
  listCategories,
  updateCategory,
} from "@/modules/catalog/taxonomy/category-service";
import {
  activateFabricCode,
  createFabricCode,
  deactivateFabricCode,
  getFabricCodeById,
  listFabricCodes,
  updateFabricCode,
} from "@/modules/catalog/taxonomy/fabric-service";
import type {
  AdminProductListFilter,
  CatalogCategoryDto,
  CatalogFabricCodeDto,
  CatalogProductDto,
} from "@/modules/catalog/types";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";
import { CatalogDomainError } from "@/modules/catalog/errors";

type UnknownRecord = Record<string, unknown>;

function asRecord(input: unknown): UnknownRecord {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new CatalogDomainError(
      "VALIDATION",
      "Request body must be an object.",
    );
  }
  return input as UnknownRecord;
}

/**
 * Protected catalog admin operations.
 * Every entry enforces requireStaffPermission(admin.catalog.manage).
 * actorUserId is always taken from authorized claims — never from client input.
 */
export async function adminListProducts(
  prisma: PrismaClient,
  claims: SessionClaims,
  filter: AdminProductListFilter = {},
): Promise<CatalogProductDto[]> {
  await authorizeCatalogAdmin(prisma, claims);
  return listProductsForAdmin(prisma, filter);
}

export async function adminGetProduct(
  prisma: PrismaClient,
  claims: SessionClaims,
  productId: string,
): Promise<CatalogProductDto> {
  await authorizeCatalogAdmin(prisma, claims);
  const product = await getProductByIdForAdmin(prisma, productId);
  if (!product) {
    throw new CatalogDomainError("NOT_FOUND", "Product not found.");
  }
  return product;
}

export async function adminCreateProduct(
  prisma: PrismaClient,
  claims: SessionClaims,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  const safe = omitClientActorFields(asRecord(rawInput));
  return createProduct(prisma, { ...safe, actorUserId });
}

export async function adminUpdateProduct(
  prisma: PrismaClient,
  claims: SessionClaims,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  const safe = omitClientActorFields(asRecord(rawInput));
  return updateProduct(prisma, { ...safe, actorUserId });
}

export async function adminPublishProduct(
  prisma: PrismaClient,
  claims: SessionClaims,
  productId: string,
): Promise<CatalogProductDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return publishProduct(prisma, { productId, actorUserId });
}

export async function adminUnpublishProduct(
  prisma: PrismaClient,
  claims: SessionClaims,
  productId: string,
): Promise<CatalogProductDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return unpublishProduct(prisma, { productId, actorUserId });
}

export async function adminArchiveProduct(
  prisma: PrismaClient,
  claims: SessionClaims,
  productId: string,
): Promise<CatalogProductDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return archiveProduct(prisma, { productId, actorUserId });
}

export async function adminRestoreProduct(
  prisma: PrismaClient,
  claims: SessionClaims,
  productId: string,
): Promise<CatalogProductDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return restoreProduct(prisma, { productId, actorUserId });
}

export async function adminSetRelatedProducts(
  prisma: PrismaClient,
  claims: SessionClaims,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  const safe = omitClientActorFields(asRecord(rawInput));
  return setRelatedProducts(prisma, { ...safe, actorUserId });
}

export async function adminListCategories(
  prisma: PrismaClient,
  claims: SessionClaims,
  options: { includeInactive?: boolean } = {},
): Promise<CatalogCategoryDto[]> {
  await authorizeCatalogAdmin(prisma, claims);
  return listCategories(prisma, options);
}

export async function adminGetCategory(
  prisma: PrismaClient,
  claims: SessionClaims,
  categoryId: string,
): Promise<CatalogCategoryDto> {
  await authorizeCatalogAdmin(prisma, claims);
  const category = await getCategoryById(prisma, categoryId);
  if (!category) {
    throw new CatalogDomainError("NOT_FOUND", "Category not found.");
  }
  return category;
}

export async function adminCreateCategory(
  prisma: PrismaClient,
  claims: SessionClaims,
  rawInput: unknown,
): Promise<CatalogCategoryDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  const safe = omitClientActorFields(asRecord(rawInput));
  return createCategory(prisma, { ...safe, actorUserId });
}

export async function adminUpdateCategory(
  prisma: PrismaClient,
  claims: SessionClaims,
  rawInput: unknown,
): Promise<CatalogCategoryDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  const safe = omitClientActorFields(asRecord(rawInput));
  return updateCategory(prisma, { ...safe, actorUserId });
}

export async function adminDeactivateCategory(
  prisma: PrismaClient,
  claims: SessionClaims,
  categoryId: string,
): Promise<CatalogCategoryDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return deactivateCategory(prisma, { categoryId, actorUserId });
}

export async function adminActivateCategory(
  prisma: PrismaClient,
  claims: SessionClaims,
  categoryId: string,
): Promise<CatalogCategoryDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return activateCategory(prisma, { categoryId, actorUserId });
}

export async function adminListFabricCodes(
  prisma: PrismaClient,
  claims: SessionClaims,
  options: { includeInactive?: boolean } = {},
): Promise<CatalogFabricCodeDto[]> {
  await authorizeCatalogAdmin(prisma, claims);
  return listFabricCodes(prisma, options);
}

export async function adminGetFabricCode(
  prisma: PrismaClient,
  claims: SessionClaims,
  fabricCodeId: string,
): Promise<CatalogFabricCodeDto> {
  await authorizeCatalogAdmin(prisma, claims);
  const fabric = await getFabricCodeById(prisma, fabricCodeId);
  if (!fabric) {
    throw new CatalogDomainError("NOT_FOUND", "Fabric code not found.");
  }
  return fabric;
}

export async function adminCreateFabricCode(
  prisma: PrismaClient,
  claims: SessionClaims,
  rawInput: unknown,
): Promise<CatalogFabricCodeDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  const safe = omitClientActorFields(asRecord(rawInput));
  return createFabricCode(prisma, { ...safe, actorUserId });
}

export async function adminUpdateFabricCode(
  prisma: PrismaClient,
  claims: SessionClaims,
  rawInput: unknown,
): Promise<CatalogFabricCodeDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  const safe = omitClientActorFields(asRecord(rawInput));
  return updateFabricCode(prisma, { ...safe, actorUserId });
}

export async function adminDeactivateFabricCode(
  prisma: PrismaClient,
  claims: SessionClaims,
  fabricCodeId: string,
): Promise<CatalogFabricCodeDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return deactivateFabricCode(prisma, { fabricCodeId, actorUserId });
}

export async function adminActivateFabricCode(
  prisma: PrismaClient,
  claims: SessionClaims,
  fabricCodeId: string,
): Promise<CatalogFabricCodeDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return activateFabricCode(prisma, { fabricCodeId, actorUserId });
}
