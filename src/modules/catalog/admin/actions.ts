"use server";

import { getPrismaClient } from "@/lib/db";
import {
  adminListProductImages,
  adminRemoveProductImage,
  adminReorderProductImages,
  adminReplaceProductImage,
  adminSetPrimaryProductImage,
  adminUploadProductImage,
} from "@/modules/catalog/admin/image-operations";
import {
  adminActivateCategory,
  adminActivateFabricCode,
  adminArchiveProduct,
  adminCreateCategory,
  adminCreateFabricCode,
  adminCreateProduct,
  adminDeactivateCategory,
  adminDeactivateFabricCode,
  adminGetCategory,
  adminGetFabricCode,
  adminGetProduct,
  adminListCategories,
  adminListFabricCodes,
  adminListProducts,
  adminPublishProduct,
  adminRestoreProduct,
  adminSetRelatedProducts,
  adminUnpublishProduct,
  adminUpdateCategory,
  adminUpdateFabricCode,
  adminUpdateProduct,
} from "@/modules/catalog/admin/operations";
import type { CatalogProductImageDto } from "@/modules/catalog/media/dto";
import { PRODUCT_IMAGE_MAX_BYTES } from "@/modules/catalog/media/constants";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  catalogAdminOk,
  mapCatalogAdminError,
  type CatalogAdminResult,
} from "@/modules/catalog/admin/result";
import { authorizeCatalogAdmin } from "@/modules/catalog/admin/authorize-catalog-admin";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import type {
  AdminProductListFilter,
  CatalogCategoryDto,
  CatalogFabricCodeDto,
  CatalogProductDto,
} from "@/modules/catalog/types";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { consumeRateLimit } from "@/modules/identity/rate-limit";
import { invalidateStorefrontCatalogCache } from "@/modules/storefront/cache";

async function withCatalogAdminSession<T>(
  run: (
    prisma: ReturnType<typeof getPrismaClient>,
    claims: ReturnType<typeof sessionClaimsFromAuthSession>,
  ) => Promise<T>,
  options?: { mutate?: boolean },
): Promise<CatalogAdminResult<T>> {
  try {
    const prisma = getPrismaClient();
    const session = await auth();
    const claims = sessionClaimsFromAuthSession(session);
    if (!claims.sub) {
      throw new AuthorizationError("Authentication required.");
    }
    // Entry-point enforcement (operations re-check independently).
    const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
    if (options?.mutate) {
      await consumeRateLimit(prisma, {
        bucketKey: `admin-catalog-mut:${actorUserId}`,
        limit: 60,
        windowMs: 60_000,
      });
    }
    const data = await run(prisma, claims);
    if (options?.mutate) {
      invalidateStorefrontCatalogCache();
    }
    return catalogAdminOk(data);
  } catch (error: unknown) {
    return mapCatalogAdminError(error);
  }
}

export async function listProductsAdminAction(
  filter: AdminProductListFilter = {},
): Promise<CatalogAdminResult<CatalogProductDto[]>> {
  return withCatalogAdminSession((prisma, claims) =>
    adminListProducts(prisma, claims, filter),
  );
}

export async function getProductAdminAction(
  productId: string,
): Promise<CatalogAdminResult<CatalogProductDto>> {
  return withCatalogAdminSession((prisma, claims) =>
    adminGetProduct(prisma, claims, productId),
  );
}

export async function createProductAdminAction(
  input: unknown,
): Promise<CatalogAdminResult<CatalogProductDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminCreateProduct(prisma, claims, input),
    { mutate: true },
  );
}

export async function updateProductAdminAction(
  input: unknown,
): Promise<CatalogAdminResult<CatalogProductDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminUpdateProduct(prisma, claims, input),
    { mutate: true },
  );
}

export async function publishProductAdminAction(
  productId: string,
): Promise<CatalogAdminResult<CatalogProductDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminPublishProduct(prisma, claims, productId),
    { mutate: true },
  );
}

export async function unpublishProductAdminAction(
  productId: string,
): Promise<CatalogAdminResult<CatalogProductDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminUnpublishProduct(prisma, claims, productId),
    { mutate: true },
  );
}

export async function archiveProductAdminAction(
  productId: string,
): Promise<CatalogAdminResult<CatalogProductDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminArchiveProduct(prisma, claims, productId),
    { mutate: true },
  );
}

export async function restoreProductAdminAction(
  productId: string,
): Promise<CatalogAdminResult<CatalogProductDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminRestoreProduct(prisma, claims, productId),
    { mutate: true },
  );
}

export async function setRelatedProductsAdminAction(
  input: unknown,
): Promise<CatalogAdminResult<CatalogProductDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminSetRelatedProducts(prisma, claims, input),
    { mutate: true },
  );
}

export async function listCategoriesAdminAction(
  options: { includeInactive?: boolean } = {},
): Promise<CatalogAdminResult<CatalogCategoryDto[]>> {
  return withCatalogAdminSession((prisma, claims) =>
    adminListCategories(prisma, claims, options),
  );
}

export async function getCategoryAdminAction(
  categoryId: string,
): Promise<CatalogAdminResult<CatalogCategoryDto>> {
  return withCatalogAdminSession((prisma, claims) =>
    adminGetCategory(prisma, claims, categoryId),
  );
}

export async function createCategoryAdminAction(
  input: unknown,
): Promise<CatalogAdminResult<CatalogCategoryDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminCreateCategory(prisma, claims, input),
    { mutate: true },
  );
}

export async function updateCategoryAdminAction(
  input: unknown,
): Promise<CatalogAdminResult<CatalogCategoryDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminUpdateCategory(prisma, claims, input),
    { mutate: true },
  );
}

export async function deactivateCategoryAdminAction(
  categoryId: string,
): Promise<CatalogAdminResult<CatalogCategoryDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminDeactivateCategory(prisma, claims, categoryId),
    { mutate: true },
  );
}

export async function activateCategoryAdminAction(
  categoryId: string,
): Promise<CatalogAdminResult<CatalogCategoryDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminActivateCategory(prisma, claims, categoryId),
    { mutate: true },
  );
}

export async function listFabricCodesAdminAction(
  options: { includeInactive?: boolean } = {},
): Promise<CatalogAdminResult<CatalogFabricCodeDto[]>> {
  return withCatalogAdminSession((prisma, claims) =>
    adminListFabricCodes(prisma, claims, options),
  );
}

export async function getFabricCodeAdminAction(
  fabricCodeId: string,
): Promise<CatalogAdminResult<CatalogFabricCodeDto>> {
  return withCatalogAdminSession((prisma, claims) =>
    adminGetFabricCode(prisma, claims, fabricCodeId),
  );
}

export async function createFabricCodeAdminAction(
  input: unknown,
): Promise<CatalogAdminResult<CatalogFabricCodeDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminCreateFabricCode(prisma, claims, input),
    { mutate: true },
  );
}

export async function updateFabricCodeAdminAction(
  input: unknown,
): Promise<CatalogAdminResult<CatalogFabricCodeDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminUpdateFabricCode(prisma, claims, input),
    { mutate: true },
  );
}

export async function deactivateFabricCodeAdminAction(
  fabricCodeId: string,
): Promise<CatalogAdminResult<CatalogFabricCodeDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminDeactivateFabricCode(prisma, claims, fabricCodeId),
    { mutate: true },
  );
}

export async function activateFabricCodeAdminAction(
  fabricCodeId: string,
): Promise<CatalogAdminResult<CatalogFabricCodeDto>> {
  return withCatalogAdminSession(
    (prisma, claims) => adminActivateFabricCode(prisma, claims, fabricCodeId),
    { mutate: true },
  );
}

export async function listProductImagesAdminAction(
  productId: string,
): Promise<CatalogAdminResult<CatalogProductImageDto[]>> {
  return withCatalogAdminSession((prisma, claims) =>
    adminListProductImages(prisma, claims, productId),
  );
}

async function readSingleImageFile(
  formData: FormData,
): Promise<{ bytes: Buffer; alt: string | null }> {
  const file = formData.get("file");
  if (!(file instanceof File)) {
    throw new CatalogDomainError("VALIDATION", "An image file is required.");
  }
  if (file.size <= 0 || file.size > PRODUCT_IMAGE_MAX_BYTES) {
    throw new CatalogDomainError(
      "VALIDATION",
      "Image exceeds the 15 MB size limit.",
    );
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const altRaw = formData.get("alt");
  const alt =
    typeof altRaw === "string" && altRaw.trim().length > 0
      ? altRaw.trim()
      : null;
  return { bytes, alt };
}

/** One image per request — do not batch large uploads. */
export async function uploadProductImageAdminAction(
  productId: string,
  formData: FormData,
): Promise<CatalogAdminResult<CatalogProductImageDto>> {
  return withCatalogAdminSession(
    async (prisma, claims) => {
      const { bytes, alt } = await readSingleImageFile(formData);
      const makePrimary = formData.get("makePrimary") === "true";
      return adminUploadProductImage(prisma, claims, {
        productId,
        bytes,
        alt,
        makePrimary,
      });
    },
    { mutate: true },
  );
}

export async function replaceProductImageAdminAction(
  productId: string,
  imageId: string,
  formData: FormData,
): Promise<CatalogAdminResult<CatalogProductImageDto>> {
  return withCatalogAdminSession(
    async (prisma, claims) => {
      const { bytes, alt } = await readSingleImageFile(formData);
      return adminReplaceProductImage(prisma, claims, {
        productId,
        imageId,
        bytes,
        alt,
      });
    },
    { mutate: true },
  );
}

export async function removeProductImageAdminAction(
  productId: string,
  imageId: string,
): Promise<CatalogAdminResult<{ removed: true }>> {
  return withCatalogAdminSession(
    async (prisma, claims) => {
      await adminRemoveProductImage(prisma, claims, { productId, imageId });
      return { removed: true as const };
    },
    { mutate: true },
  );
}

export async function setPrimaryProductImageAdminAction(
  productId: string,
  imageId: string,
): Promise<CatalogAdminResult<CatalogProductImageDto>> {
  return withCatalogAdminSession(
    (prisma, claims) =>
      adminSetPrimaryProductImage(prisma, claims, { productId, imageId }),
    { mutate: true },
  );
}

export async function reorderProductImagesAdminAction(
  productId: string,
  orderedImageIds: string[],
): Promise<CatalogAdminResult<CatalogProductImageDto[]>> {
  return withCatalogAdminSession(
    (prisma, claims) =>
      adminReorderProductImages(prisma, claims, {
        productId,
        orderedImageIds,
      }),
    { mutate: true },
  );
}
