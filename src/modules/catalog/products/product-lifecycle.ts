import {
  AuditEventType,
  type PrismaClient,
  type Product,
  type ProductStatus,
} from "@/generated/prisma/client";
import { recordCatalogAudit } from "@/modules/catalog/audit";
import { CatalogDomainError } from "@/modules/catalog/errors";
import { toCatalogProductDto } from "@/modules/catalog/mappers";
import type { CatalogProductDto } from "@/modules/catalog/types";
import { parseOrThrow } from "@/modules/catalog/validation";
import { z } from "zod";

const lifecycleInputSchema = z.object({
  productId: z.string().min(1),
  actorUserId: z.string().min(1),
});

const productInclude = {
  relationsFrom: {
    select: { relatedProductId: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
  },
};

function assertTransition(
  product: Product,
  action: "publish" | "unpublish" | "archive" | "restore",
): void {
  const status = product.status;
  switch (action) {
    case "publish":
      if (status !== "DRAFT" && status !== "UNPUBLISHED") {
        throw new CatalogDomainError(
          "INVALID_TRANSITION",
          `Cannot publish a product in status ${status}.`,
        );
      }
      return;
    case "unpublish":
      if (status !== "PUBLISHED") {
        throw new CatalogDomainError(
          "INVALID_TRANSITION",
          `Cannot unpublish a product in status ${status}.`,
        );
      }
      return;
    case "archive":
      if (status === "ARCHIVED") {
        throw new CatalogDomainError(
          "INVALID_TRANSITION",
          "Product is already archived.",
        );
      }
      return;
    case "restore":
      if (status !== "ARCHIVED") {
        throw new CatalogDomainError(
          "INVALID_TRANSITION",
          "Only archived products can be restored.",
        );
      }
      return;
    default: {
      const _exhaustive: never = action;
      throw new CatalogDomainError(
        "INVALID_TRANSITION",
        `Unknown lifecycle action: ${_exhaustive}`,
      );
    }
  }
}

/**
 * Lifecycle mutations are intentionally separate from updateProduct so status
 * cannot be published through a generic product update payload.
 * Callers must already authorize staff catalog permissions at the API boundary.
 */
export async function publishProduct(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const input = parseOrThrow(lifecycleInputSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
    });
    if (!product) {
      throw new CatalogDomainError("NOT_FOUND", "Product not found.");
    }
    assertTransition(product, "publish");
    const publishedAt = new Date();

    const updated = await tx.product.update({
      where: { id: product.id },
      data: {
        status: "PUBLISHED" satisfies ProductStatus,
        publishedAt,
        unpublishedAt: null,
        archivedAt: null,
        updatedByUserId: input.actorUserId,
      },
      include: productInclude,
    });

    await recordCatalogAudit(tx, {
      type: AuditEventType.CATALOG_PRODUCT_PUBLISHED,
      actorUserId: input.actorUserId,
      metadata: {
        productId: updated.id,
        slug: updated.slug,
        previousStatus: product.status,
        publishedAt: publishedAt.toISOString(),
      },
    });

    return toCatalogProductDto(updated);
  });
}

export async function unpublishProduct(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const input = parseOrThrow(lifecycleInputSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
    });
    if (!product) {
      throw new CatalogDomainError("NOT_FOUND", "Product not found.");
    }
    assertTransition(product, "unpublish");
    const unpublishedAt = new Date();

    const updated = await tx.product.update({
      where: { id: product.id },
      data: {
        status: "UNPUBLISHED",
        unpublishedAt,
        updatedByUserId: input.actorUserId,
      },
      include: productInclude,
    });

    await recordCatalogAudit(tx, {
      type: AuditEventType.CATALOG_PRODUCT_UNPUBLISHED,
      actorUserId: input.actorUserId,
      metadata: {
        productId: updated.id,
        slug: updated.slug,
        previousStatus: product.status,
        unpublishedAt: unpublishedAt.toISOString(),
      },
    });

    return toCatalogProductDto(updated);
  });
}

export async function archiveProduct(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const input = parseOrThrow(lifecycleInputSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
    });
    if (!product) {
      throw new CatalogDomainError("NOT_FOUND", "Product not found.");
    }
    assertTransition(product, "archive");
    const archivedAt = new Date();

    const updated = await tx.product.update({
      where: { id: product.id },
      data: {
        status: "ARCHIVED",
        archivedAt,
        updatedByUserId: input.actorUserId,
      },
      include: productInclude,
    });

    await recordCatalogAudit(tx, {
      type: AuditEventType.CATALOG_PRODUCT_ARCHIVED,
      actorUserId: input.actorUserId,
      metadata: {
        productId: updated.id,
        slug: updated.slug,
        previousStatus: product.status,
        archivedAt: archivedAt.toISOString(),
      },
    });

    return toCatalogProductDto(updated);
  });
}

export async function restoreProduct(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const input = parseOrThrow(lifecycleInputSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
    });
    if (!product) {
      throw new CatalogDomainError("NOT_FOUND", "Product not found.");
    }
    assertTransition(product, "restore");

    const updated = await tx.product.update({
      where: { id: product.id },
      data: {
        status: "DRAFT",
        archivedAt: null,
        updatedByUserId: input.actorUserId,
      },
      include: productInclude,
    });

    await recordCatalogAudit(tx, {
      type: AuditEventType.CATALOG_PRODUCT_RESTORED,
      actorUserId: input.actorUserId,
      metadata: {
        productId: updated.id,
        slug: updated.slug,
        previousStatus: product.status,
        restoredTo: "DRAFT",
      },
    });

    return toCatalogProductDto(updated);
  });
}
