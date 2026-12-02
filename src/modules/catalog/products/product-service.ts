import {
  AuditEventType,
  type Prisma,
  type PrismaClient,
  type ProductStatus,
} from "@/generated/prisma/client";
import { recordCatalogAudit } from "@/modules/catalog/audit";
import { CatalogDomainError } from "@/modules/catalog/errors";
import { toCatalogProductDto } from "@/modules/catalog/mappers";
import {
  assertActiveCategory,
  assertActiveFabricCode,
  assertRelatedProducts,
  isUniqueConstraintError,
} from "@/modules/catalog/references";
import type {
  AdminProductListFilter,
  CatalogProductDto,
} from "@/modules/catalog/types";
import {
  createProductInputSchema,
  normalizePricingFields,
  parseOrThrow,
  setRelatedProductsInputSchema,
  updateProductInputSchema,
} from "@/modules/catalog/validation";

const productInclude = {
  relationsFrom: {
    select: { relatedProductId: true, sortOrder: true },
    orderBy: { sortOrder: "asc" as const },
  },
};

async function replaceRelations(
  tx: Prisma.TransactionClient,
  productId: string,
  relatedProductIds: string[],
): Promise<void> {
  await assertRelatedProducts(tx, productId, relatedProductIds);
  await tx.productRelation.deleteMany({ where: { productId } });
  if (relatedProductIds.length === 0) {
    return;
  }
  await tx.productRelation.createMany({
    data: relatedProductIds.map((relatedProductId, index) => ({
      productId,
      relatedProductId,
      sortOrder: index,
    })),
  });
}

/**
 * Catalog product mutations assume the caller already authorized
 * `admin.catalog.manage` (or equivalent) at the API/action boundary.
 * Domain services require actorUserId for audit attribution only.
 */
export async function createProduct(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const input = parseOrThrow(createProductInputSchema, rawInput);
  const pricing = normalizePricingFields({
    pricingKind: input.pricingKind,
    pricePaisa: input.pricePaisa ?? null,
    currency: input.currency,
  });

  try {
    return await prisma.$transaction(async (tx) => {
      await assertActiveCategory(tx, input.categoryId);
      await assertActiveFabricCode(tx, input.fabricCodeId);

      const created = await tx.product.create({
        data: {
          slug: input.slug,
          name: input.name,
          description: input.description,
          specifications: input.specifications ?? null,
          categoryId: input.categoryId,
          fabricCodeId: input.fabricCodeId ?? null,
          pricingKind: pricing.pricingKind,
          pricePaisa: pricing.pricePaisa,
          currency: pricing.currency,
          availability: input.availability,
          status: "DRAFT",
          sizes: input.sizes,
          seoTitle: input.seoTitle ?? null,
          seoDescription: input.seoDescription ?? null,
          createdByUserId: input.actorUserId,
          updatedByUserId: input.actorUserId,
        },
      });

      await replaceRelations(tx, created.id, input.relatedProductIds);

      await recordCatalogAudit(tx, {
        type: AuditEventType.CATALOG_PRODUCT_CREATED,
        actorUserId: input.actorUserId,
        metadata: {
          productId: created.id,
          slug: created.slug,
          status: created.status,
        },
      });

      const full = await tx.product.findUniqueOrThrow({
        where: { id: created.id },
        include: productInclude,
      });
      return toCatalogProductDto(full);
    });
  } catch (error) {
    if (error instanceof CatalogDomainError) {
      throw error;
    }
    if (isUniqueConstraintError(error)) {
      throw new CatalogDomainError(
        "CONFLICT",
        "A product with this slug already exists.",
      );
    }
    throw error;
  }
}

export async function updateProduct(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const input = parseOrThrow(updateProductInputSchema, rawInput);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id: input.productId },
      });
      if (!existing) {
        throw new CatalogDomainError("NOT_FOUND", "Product not found.");
      }
      if (existing.status === "ARCHIVED") {
        throw new CatalogDomainError(
          "INVALID_TRANSITION",
          "Archived products must be restored before editing.",
        );
      }

      if (input.categoryId) {
        await assertActiveCategory(tx, input.categoryId);
      }
      if (input.fabricCodeId !== undefined) {
        await assertActiveFabricCode(tx, input.fabricCodeId);
      }

      const nextPricingKind = input.pricingKind ?? existing.pricingKind;
      const nextCurrency = input.currency ?? existing.currency;
      const nextPricePaisa =
        input.pricePaisa !== undefined
          ? input.pricePaisa
          : existing.pricePaisa === null
            ? null
            : existing.pricePaisa.toString();

      const pricing = normalizePricingFields({
        pricingKind: nextPricingKind,
        pricePaisa: nextPricePaisa,
        currency: nextCurrency,
      });

      const updated = await tx.product.update({
        where: { id: existing.id },
        data: {
          slug: input.slug,
          name: input.name,
          description: input.description,
          specifications:
            input.specifications === undefined
              ? undefined
              : input.specifications,
          categoryId: input.categoryId,
          fabricCodeId:
            input.fabricCodeId === undefined ? undefined : input.fabricCodeId,
          pricingKind: pricing.pricingKind,
          pricePaisa: pricing.pricePaisa,
          currency: pricing.currency,
          availability: input.availability,
          sizes: input.sizes,
          seoTitle: input.seoTitle === undefined ? undefined : input.seoTitle,
          seoDescription:
            input.seoDescription === undefined
              ? undefined
              : input.seoDescription,
          updatedByUserId: input.actorUserId,
        },
        include: productInclude,
      });

      await recordCatalogAudit(tx, {
        type: AuditEventType.CATALOG_PRODUCT_UPDATED,
        actorUserId: input.actorUserId,
        metadata: {
          productId: updated.id,
          slug: updated.slug,
          status: updated.status,
        },
      });

      return toCatalogProductDto(updated);
    });
  } catch (error) {
    if (error instanceof CatalogDomainError) {
      throw error;
    }
    if (isUniqueConstraintError(error)) {
      throw new CatalogDomainError(
        "CONFLICT",
        "A product with this slug already exists.",
      );
    }
    throw error;
  }
}

export async function getProductByIdForAdmin(
  prisma: PrismaClient,
  productId: string,
): Promise<CatalogProductDto | null> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: productInclude,
  });
  return product ? toCatalogProductDto(product) : null;
}

/** Public accessor — PUBLISHED only, active category required. */
export async function getPublishedProductBySlug(
  prisma: PrismaClient,
  slug: string,
): Promise<CatalogProductDto | null> {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      status: "PUBLISHED",
      category: { isActive: true },
    },
    include: productInclude,
  });
  return product ? toCatalogProductDto(product) : null;
}

export async function listProductsForAdmin(
  prisma: PrismaClient,
  filter: AdminProductListFilter = {},
): Promise<CatalogProductDto[]> {
  const take = Math.min(Math.max(filter.take ?? 50, 1), 200);
  const skip = Math.max(filter.skip ?? 0, 0);

  const statusFilter: ProductStatus[] | undefined = (() => {
    if (filter.status) {
      return Array.isArray(filter.status) ? filter.status : [filter.status];
    }
    if (filter.includeArchived) {
      return undefined;
    }
    return ["DRAFT", "PUBLISHED", "UNPUBLISHED"];
  })();

  const products = await prisma.product.findMany({
    where: {
      categoryId: filter.categoryId,
      fabricCodeId: filter.fabricCodeId,
      status: statusFilter ? { in: statusFilter } : undefined,
      OR: filter.search
        ? [
            {
              name: {
                contains: filter.search,
                mode: "insensitive",
              },
            },
            {
              slug: {
                contains: filter.search,
                mode: "insensitive",
              },
            },
          ]
        : undefined,
    },
    include: productInclude,
    orderBy: [{ updatedAt: "desc" }],
    take,
    skip,
  });

  return products.map(toCatalogProductDto);
}

export async function setRelatedProducts(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogProductDto> {
  const input = parseOrThrow(setRelatedProductsInputSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.product.findUnique({
      where: { id: input.productId },
    });
    if (!existing) {
      throw new CatalogDomainError("NOT_FOUND", "Product not found.");
    }
    if (existing.status === "ARCHIVED") {
      throw new CatalogDomainError(
        "INVALID_TRANSITION",
        "Archived products must be restored before editing relations.",
      );
    }

    await replaceRelations(tx, existing.id, input.relatedProductIds);

    await recordCatalogAudit(tx, {
      type: AuditEventType.CATALOG_PRODUCT_UPDATED,
      actorUserId: input.actorUserId,
      metadata: {
        productId: existing.id,
        slug: existing.slug,
        relationCount: input.relatedProductIds.length,
      },
    });

    const full = await tx.product.findUniqueOrThrow({
      where: { id: existing.id },
      include: productInclude,
    });
    return toCatalogProductDto(full);
  });
}
