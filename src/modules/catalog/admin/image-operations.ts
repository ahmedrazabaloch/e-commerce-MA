import type { PrismaClient } from "@/generated/prisma/client";
import { authorizeCatalogAdmin } from "@/modules/catalog/admin/authorize-catalog-admin";
import type { CatalogProductImageDto } from "@/modules/catalog/media/dto";
import {
  listProductImages,
  removeProductImage,
  reorderProductImages,
  replaceProductImage,
  setPrimaryProductImage,
  uploadProductImage,
  type ProductImageReplaceHooks,
} from "@/modules/catalog/media/image-service";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";

export async function adminListProductImages(
  prisma: PrismaClient,
  claims: SessionClaims,
  productId: string,
): Promise<CatalogProductImageDto[]> {
  await authorizeCatalogAdmin(prisma, claims);
  return listProductImages(prisma, productId);
}

export async function adminUploadProductImage(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    productId: string;
    bytes: Buffer;
    alt?: string | null;
    makePrimary?: boolean;
  },
): Promise<CatalogProductImageDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return uploadProductImage(prisma, {
    productId: input.productId,
    actorUserId,
    bytes: input.bytes,
    alt: input.alt,
    makePrimary: input.makePrimary,
  });
}

export async function adminReplaceProductImage(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    productId: string;
    imageId: string;
    bytes: Buffer;
    alt?: string | null;
    hooks?: ProductImageReplaceHooks;
  },
): Promise<CatalogProductImageDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return replaceProductImage(prisma, {
    productId: input.productId,
    imageId: input.imageId,
    actorUserId,
    bytes: input.bytes,
    alt: input.alt,
    hooks: input.hooks,
  });
}

export async function adminRemoveProductImage(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: { productId: string; imageId: string },
): Promise<void> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  await removeProductImage(prisma, {
    productId: input.productId,
    imageId: input.imageId,
    actorUserId,
  });
}

export async function adminSetPrimaryProductImage(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: { productId: string; imageId: string },
): Promise<CatalogProductImageDto> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return setPrimaryProductImage(prisma, {
    productId: input.productId,
    imageId: input.imageId,
    actorUserId,
  });
}

export async function adminReorderProductImages(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: { productId: string; orderedImageIds: string[] },
): Promise<CatalogProductImageDto[]> {
  const { actorUserId } = await authorizeCatalogAdmin(prisma, claims);
  return reorderProductImages(prisma, {
    productId: input.productId,
    actorUserId,
    orderedImageIds: input.orderedImageIds,
  });
}
