import { createId } from "@/modules/catalog/media/create-id";
import { recordCatalogAudit } from "@/modules/catalog/audit";
import { CatalogDomainError } from "@/modules/catalog/errors";
import {
  PRODUCT_IMAGE_MAX_COUNT,
  type ProductImageVariant,
} from "@/modules/catalog/media/constants";
import { detectAllowedImageMime } from "@/modules/catalog/media/detect";
import {
  assertMediaDiskSpace,
  isEnospcError,
  mapFilesystemWriteError,
} from "@/modules/catalog/media/disk-space";
import {
  toCatalogProductImageDto,
  type CatalogProductImageDto,
} from "@/modules/catalog/media/dto";
import {
  mediaVersionFromChecksum,
  relativeOriginalPath,
  relativeVariantPath,
} from "@/modules/catalog/media/paths";
import { processProductImageBuffer } from "@/modules/catalog/media/process";
import {
  assertReadableMediaFile,
  mediaAbsoluteFromRelative,
  removeMediaFileIfExists,
  withTempWorkDir,
  writeBufferAtomic,
} from "@/modules/catalog/media/storage";
import { withProductImageLock } from "@/modules/identity/crypto/advisory-lock";
import type { PrismaClient } from "@/generated/prisma/client";
import { readFile } from "node:fs/promises";
import path from "node:path";

/** Test-only hooks to simulate interruption at replace boundaries. */
export type ProductImageReplaceHooks = {
  afterFilesWritten?: () => void | Promise<void>;
  beforeDbCommit?: () => void | Promise<void>;
  afterDbCommitted?: () => void | Promise<void>;
  beforeOldFileCleanup?: () => void | Promise<void>;
};

async function requireProduct(prisma: PrismaClient, productId: string) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, status: true },
  });
  if (!product) {
    throw new CatalogDomainError("NOT_FOUND", "Product not found.");
  }
  return product;
}

function rethrowMediaWriteError(error: unknown): never {
  if (error instanceof CatalogDomainError) {
    throw error;
  }
  if (isEnospcError(error)) {
    mapFilesystemWriteError(error);
  }
  throw error;
}

export async function listProductImages(
  prisma: PrismaClient,
  productId: string,
): Promise<CatalogProductImageDto[]> {
  await requireProduct(prisma, productId);
  const rows = await prisma.productImage.findMany({
    where: { productId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map(toCatalogProductImageDto);
}

export async function uploadProductImage(
  prisma: PrismaClient,
  input: {
    productId: string;
    actorUserId: string;
    bytes: Buffer;
    alt?: string | null;
    makePrimary?: boolean;
  },
): Promise<CatalogProductImageDto> {
  await requireProduct(prisma, input.productId);
  await assertMediaDiskSpace(input.bytes.byteLength);
  const mime = await detectAllowedImageMime(input.bytes);
  const processed = await processProductImageBuffer(input.bytes);

  const staged = await withTempWorkDir(async (tempDir) => {
    const imageId = createId();
    const originalRel = relativeOriginalPath(input.productId, imageId, mime);
    const webpRel = relativeVariantPath(input.productId, imageId, "webp");
    const avifRel = relativeVariantPath(input.productId, imageId, "avif");

    const tempOriginal = path.join(tempDir, "original.bin");
    const tempWebp = path.join(tempDir, "variant.webp");
    const tempAvif = path.join(tempDir, "variant.avif");
    try {
      await writeBufferAtomic(tempOriginal, input.bytes);
      await writeBufferAtomic(tempWebp, processed.webp);
      await writeBufferAtomic(tempAvif, processed.avif);
    } catch (error: unknown) {
      rethrowMediaWriteError(error);
    }

    let created;
    try {
      created = await withProductImageLock(
        prisma,
        input.productId,
        async (tx) => {
          const count = await tx.productImage.count({
            where: { productId: input.productId },
          });
          if (count >= PRODUCT_IMAGE_MAX_COUNT) {
            throw new CatalogDomainError(
              "CONFLICT",
              `A product may have at most ${PRODUCT_IMAGE_MAX_COUNT} images.`,
            );
          }

          const makePrimary = input.makePrimary === true || count === 0;
          if (makePrimary) {
            await tx.productImage.updateMany({
              where: { productId: input.productId, isPrimary: true },
              data: { isPrimary: false },
            });
          }

          const maxSort = await tx.productImage.aggregate({
            where: { productId: input.productId },
            _max: { sortOrder: true },
          });
          const sortOrder = (maxSort._max.sortOrder ?? -1) + 1;

          const row = await tx.productImage.create({
            data: {
              id: imageId,
              productId: input.productId,
              sortOrder,
              alt: input.alt?.trim() || null,
              isPrimary: makePrimary,
              originalPath: originalRel,
              originalMime: mime,
              originalBytes: input.bytes.byteLength,
              width: processed.width,
              height: processed.height,
              checksum: processed.checksum,
              webpPath: webpRel,
              avifPath: avifRel,
            },
          });

          await recordCatalogAudit(tx, {
            type: "CATALOG_PRODUCT_IMAGE_CHANGED",
            actorUserId: input.actorUserId,
            metadata: {
              productId: input.productId,
              imageId: row.id,
              action: "upload",
              isPrimary: makePrimary,
            },
          });

          return row;
        },
      );
    } catch (error: unknown) {
      throw error;
    }

    try {
      await writeBufferAtomic(
        mediaAbsoluteFromRelative(originalRel),
        await readFile(tempOriginal),
      );
      await writeBufferAtomic(
        mediaAbsoluteFromRelative(webpRel),
        await readFile(tempWebp),
      );
      await writeBufferAtomic(
        mediaAbsoluteFromRelative(avifRel),
        await readFile(tempAvif),
      );
    } catch (error: unknown) {
      // DB row exists without files — remove row so references stay consistent.
      await prisma.productImage
        .delete({ where: { id: created.id } })
        .catch(() => undefined);
      await removeMediaFileIfExists(originalRel);
      await removeMediaFileIfExists(webpRel);
      await removeMediaFileIfExists(avifRel);
      rethrowMediaWriteError(error);
    }

    return created;
  });

  return toCatalogProductImageDto(staged);
}

export async function replaceProductImage(
  prisma: PrismaClient,
  input: {
    productId: string;
    imageId: string;
    actorUserId: string;
    bytes: Buffer;
    alt?: string | null;
    /** Test-only interruption hooks. */
    hooks?: ProductImageReplaceHooks;
  },
): Promise<CatalogProductImageDto> {
  await requireProduct(prisma, input.productId);
  await assertMediaDiskSpace(input.bytes.byteLength);
  const mime = await detectAllowedImageMime(input.bytes);
  const processed = await processProductImageBuffer(input.bytes);
  const version = mediaVersionFromChecksum(processed.checksum);
  const hooks = input.hooks;

  return withTempWorkDir(async (tempDir) => {
    const tempOriginal = path.join(tempDir, "original.bin");
    const tempWebp = path.join(tempDir, "variant.webp");
    const tempAvif = path.join(tempDir, "variant.avif");
    try {
      await writeBufferAtomic(tempOriginal, input.bytes);
      await writeBufferAtomic(tempWebp, processed.webp);
      await writeBufferAtomic(tempAvif, processed.avif);
    } catch (error: unknown) {
      rethrowMediaWriteError(error);
    }

    const originalBytes = await readFile(tempOriginal);
    const webpBytes = await readFile(tempWebp);
    const avifBytes = await readFile(tempAvif);

    type ReplaceCommit = {
      row: Awaited<ReturnType<PrismaClient["productImage"]["update"]>>;
      previous: {
        originalPath: string;
        webpPath: string | null;
        avifPath: string | null;
      };
      originalRel: string;
      webpRel: string;
      avifRel: string;
    };

    let commit: ReplaceCommit;
    try {
      commit = await withProductImageLock(
        prisma,
        input.productId,
        async (tx) => {
          const existing = await tx.productImage.findFirst({
            where: { id: input.imageId, productId: input.productId },
          });
          if (!existing) {
            throw new CatalogDomainError(
              "NOT_FOUND",
              "Product image not found.",
            );
          }

          const originalRel = relativeOriginalPath(
            input.productId,
            existing.id,
            mime,
            version,
          );
          const webpRel = relativeVariantPath(
            input.productId,
            existing.id,
            "webp",
            version,
          );
          const avifRel = relativeVariantPath(
            input.productId,
            existing.id,
            "avif",
            version,
          );

          const previous = {
            originalPath: existing.originalPath,
            webpPath: existing.webpPath,
            avifPath: existing.avifPath,
          };

          // Immutable write: never overwrite currently referenced paths.
          if (
            previous.originalPath === originalRel ||
            previous.webpPath === webpRel ||
            previous.avifPath === avifRel
          ) {
            throw new CatalogDomainError(
              "CONFLICT",
              "Replacement version collides with an existing media path.",
            );
          }

          const originalAbs = mediaAbsoluteFromRelative(originalRel);
          const webpAbs = mediaAbsoluteFromRelative(webpRel);
          const avifAbs = mediaAbsoluteFromRelative(avifRel);

          let wroteNewFiles = false;
          try {
            await writeBufferAtomic(originalAbs, originalBytes);
            await writeBufferAtomic(webpAbs, webpBytes);
            await writeBufferAtomic(avifAbs, avifBytes);
            await assertReadableMediaFile(originalAbs);
            await assertReadableMediaFile(webpAbs);
            await assertReadableMediaFile(avifAbs);
            wroteNewFiles = true;

            if (hooks?.afterFilesWritten) {
              await hooks.afterFilesWritten();
            }
            if (hooks?.beforeDbCommit) {
              await hooks.beforeDbCommit();
            }

            const row = await tx.productImage.update({
              where: { id: existing.id },
              data: {
                alt:
                  input.alt === undefined
                    ? undefined
                    : input.alt?.trim() || null,
                originalPath: originalRel,
                originalMime: mime,
                originalBytes: input.bytes.byteLength,
                width: processed.width,
                height: processed.height,
                checksum: processed.checksum,
                webpPath: webpRel,
                avifPath: avifRel,
              },
            });

            await recordCatalogAudit(tx, {
              type: "CATALOG_PRODUCT_IMAGE_CHANGED",
              actorUserId: input.actorUserId,
              metadata: {
                productId: input.productId,
                imageId: row.id,
                action: "replace",
              },
            });

            return {
              row,
              previous,
              originalRel,
              webpRel,
              avifRel,
            };
          } catch (error: unknown) {
            if (wroteNewFiles) {
              await removeMediaFileIfExists(originalRel);
              await removeMediaFileIfExists(webpRel);
              await removeMediaFileIfExists(avifRel);
            }
            rethrowMediaWriteError(error);
          }
        },
      );
    } catch (error: unknown) {
      rethrowMediaWriteError(error);
    }

    if (hooks?.afterDbCommitted) {
      await hooks.afterDbCommitted();
    }

    try {
      if (hooks?.beforeOldFileCleanup) {
        await hooks.beforeOldFileCleanup();
      }
      await removeMediaFileIfExists(commit.previous.originalPath);
      await removeMediaFileIfExists(commit.previous.webpPath);
      await removeMediaFileIfExists(commit.previous.avifPath);
    } catch {
      // Best-effort only — leftover prior versions are reported by reconcile.
    }

    return toCatalogProductImageDto(commit.row);
  });
}

export async function removeProductImage(
  prisma: PrismaClient,
  input: { productId: string; imageId: string; actorUserId: string },
): Promise<void> {
  await requireProduct(prisma, input.productId);

  const removed = await withProductImageLock(
    prisma,
    input.productId,
    async (tx) => {
      const existing = await tx.productImage.findFirst({
        where: { id: input.imageId, productId: input.productId },
      });
      if (!existing) {
        throw new CatalogDomainError("NOT_FOUND", "Product image not found.");
      }

      await tx.productImage.delete({ where: { id: existing.id } });

      if (existing.isPrimary) {
        const next = await tx.productImage.findFirst({
          where: { productId: input.productId },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        });
        if (next) {
          await tx.productImage.update({
            where: { id: next.id },
            data: { isPrimary: true },
          });
        }
      }

      await recordCatalogAudit(tx, {
        type: "CATALOG_PRODUCT_IMAGE_CHANGED",
        actorUserId: input.actorUserId,
        metadata: {
          productId: input.productId,
          imageId: existing.id,
          action: "remove",
        },
      });

      return existing;
    },
  );

  await removeMediaFileIfExists(removed.originalPath);
  await removeMediaFileIfExists(removed.webpPath);
  await removeMediaFileIfExists(removed.avifPath);
}

export async function setPrimaryProductImage(
  prisma: PrismaClient,
  input: { productId: string; imageId: string; actorUserId: string },
): Promise<CatalogProductImageDto> {
  await requireProduct(prisma, input.productId);

  const row = await withProductImageLock(
    prisma,
    input.productId,
    async (tx) => {
      const existing = await tx.productImage.findFirst({
        where: { id: input.imageId, productId: input.productId },
      });
      if (!existing) {
        throw new CatalogDomainError("NOT_FOUND", "Product image not found.");
      }

      await tx.productImage.updateMany({
        where: { productId: input.productId, isPrimary: true },
        data: { isPrimary: false },
      });

      const updated = await tx.productImage.update({
        where: { id: existing.id },
        data: { isPrimary: true },
      });

      await recordCatalogAudit(tx, {
        type: "CATALOG_PRODUCT_IMAGE_CHANGED",
        actorUserId: input.actorUserId,
        metadata: {
          productId: input.productId,
          imageId: updated.id,
          action: "set_primary",
        },
      });

      return updated;
    },
  );

  return toCatalogProductImageDto(row);
}

export async function reorderProductImages(
  prisma: PrismaClient,
  input: {
    productId: string;
    actorUserId: string;
    orderedImageIds: string[];
  },
): Promise<CatalogProductImageDto[]> {
  await requireProduct(prisma, input.productId);

  await withProductImageLock(prisma, input.productId, async (tx) => {
    const existing = await tx.productImage.findMany({
      where: { productId: input.productId },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((row) => row.id));
    if (input.orderedImageIds.length !== existingIds.size) {
      throw new CatalogDomainError(
        "VALIDATION",
        "Image order must include every product image exactly once.",
      );
    }
    for (const id of input.orderedImageIds) {
      if (!existingIds.has(id)) {
        throw new CatalogDomainError(
          "VALIDATION",
          "Image order references an unknown image.",
        );
      }
    }

    for (const [index, imageId] of input.orderedImageIds.entries()) {
      await tx.productImage.update({
        where: { id: imageId },
        data: { sortOrder: index },
      });
    }

    await recordCatalogAudit(tx, {
      type: "CATALOG_PRODUCT_IMAGE_CHANGED",
      actorUserId: input.actorUserId,
      metadata: {
        productId: input.productId,
        action: "reorder",
        count: input.orderedImageIds.length,
      },
    });
  });

  return listProductImages(prisma, input.productId);
}

export async function resolveProductImageFile(
  prisma: PrismaClient,
  input: {
    productId: string;
    imageId: string;
    variant: ProductImageVariant;
    /** When false, only PUBLISHED products may be served and original is denied. */
    allowPrivate: boolean;
  },
): Promise<{ absolutePath: string; contentType: string }> {
  const product = await prisma.product.findUnique({
    where: { id: input.productId },
    select: { id: true, status: true },
  });
  if (!product) {
    throw new CatalogDomainError("NOT_FOUND", "Product not found.");
  }

  if (!input.allowPrivate && product.status !== "PUBLISHED") {
    throw new CatalogDomainError("NOT_FOUND", "Product image not found.");
  }

  if (!input.allowPrivate && input.variant === "original") {
    throw new CatalogDomainError("NOT_FOUND", "Product image not found.");
  }

  const image = await prisma.productImage.findFirst({
    where: { id: input.imageId, productId: input.productId },
  });
  if (!image) {
    throw new CatalogDomainError("NOT_FOUND", "Product image not found.");
  }

  let relative: string | null = null;
  let contentType = "application/octet-stream";
  if (input.variant === "original") {
    relative = image.originalPath;
    contentType = image.originalMime;
  } else if (input.variant === "webp") {
    relative = image.webpPath;
    contentType = "image/webp";
  } else {
    relative = image.avifPath;
    contentType = "image/avif";
  }

  if (!relative) {
    throw new CatalogDomainError("NOT_FOUND", "Product image not found.");
  }

  return {
    absolutePath: mediaAbsoluteFromRelative(relative),
    contentType,
  };
}
