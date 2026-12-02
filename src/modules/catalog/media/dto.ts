/**
 * Client-safe product image DTO.
 * Never includes filesystem paths or original private locators.
 */
export type CatalogProductImageDto = {
  id: string;
  productId: string;
  sortOrder: number;
  alt: string | null;
  isPrimary: boolean;
  originalMime: string;
  originalBytes: number;
  width: number | null;
  height: number | null;
  /** Authorized admin preview (WebP). Requires staff session. */
  adminPreviewPath: string;
  /** Public WebP path — only valid for PUBLISHED products at serve time. */
  publicWebpPath: string;
  /** Public AVIF path — only valid for PUBLISHED products at serve time. */
  publicAvifPath: string;
  createdAt: Date;
  updatedAt: Date;
};

function versionQuery(updatedAt: Date): string {
  return `v=${updatedAt.getTime()}`;
}

export function toCatalogProductImageDto(image: {
  id: string;
  productId: string;
  sortOrder: number;
  alt: string | null;
  isPrimary: boolean;
  originalMime: string;
  originalBytes: number;
  width: number | null;
  height: number | null;
  createdAt: Date;
  updatedAt: Date;
}): CatalogProductImageDto {
  const version = versionQuery(image.updatedAt);
  return {
    id: image.id,
    productId: image.productId,
    sortOrder: image.sortOrder,
    alt: image.alt,
    isPrimary: image.isPrimary,
    originalMime: image.originalMime,
    originalBytes: image.originalBytes,
    width: image.width,
    height: image.height,
    adminPreviewPath: `/api/admin/catalog/products/${image.productId}/images/${image.id}/webp?${version}`,
    publicWebpPath: `/api/media/products/${image.productId}/images/${image.id}/webp?${version}`,
    publicAvifPath: `/api/media/products/${image.productId}/images/${image.id}/avif?${version}`,
    createdAt: image.createdAt,
    updatedAt: image.updatedAt,
  };
}
