import { AuditEventType, type PrismaClient } from "@/generated/prisma/client";
import { recordCatalogAudit } from "@/modules/catalog/audit";
import { CatalogDomainError } from "@/modules/catalog/errors";
import { toCatalogCategoryDto } from "@/modules/catalog/mappers";
import { isUniqueConstraintError } from "@/modules/catalog/references";
import type { CatalogCategoryDto } from "@/modules/catalog/types";
import {
  categoryWriteSchema,
  parseOrThrow,
} from "@/modules/catalog/validation";
import { z } from "zod";

const updateCategorySchema = categoryWriteSchema
  .partial()
  .extend({
    categoryId: z.string().min(1),
    actorUserId: z.string().min(1),
  })
  .refine(
    (value) =>
      value.slug !== undefined ||
      value.name !== undefined ||
      value.tagline !== undefined ||
      value.description !== undefined ||
      value.panelTone !== undefined ||
      value.sortOrder !== undefined,
    { message: "At least one category field must be updated." },
  );

const activationSchema = z.object({
  categoryId: z.string().min(1),
  actorUserId: z.string().min(1),
});

/**
 * Taxonomy mutations assume prior staff authorization at the API boundary.
 * Hard-delete is intentionally not provided — deactivate instead.
 */
export async function createCategory(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogCategoryDto> {
  const input = parseOrThrow(categoryWriteSchema, rawInput);

  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.category.create({
        data: {
          slug: input.slug,
          name: input.name,
          tagline: input.tagline ?? null,
          description: input.description ?? null,
          panelTone: input.panelTone ?? null,
          sortOrder: input.sortOrder,
          isActive: true,
        },
      });

      await recordCatalogAudit(tx, {
        type: AuditEventType.CATALOG_CATEGORY_CHANGED,
        actorUserId: input.actorUserId,
        metadata: {
          action: "create",
          categoryId: created.id,
          slug: created.slug,
        },
      });

      return toCatalogCategoryDto(created);
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new CatalogDomainError(
        "CONFLICT",
        "A category with this slug already exists.",
      );
    }
    throw error;
  }
}

export async function updateCategory(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogCategoryDto> {
  const input = parseOrThrow(updateCategorySchema, rawInput);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.category.findUnique({
        where: { id: input.categoryId },
      });
      if (!existing) {
        throw new CatalogDomainError("NOT_FOUND", "Category not found.");
      }

      const updated = await tx.category.update({
        where: { id: existing.id },
        data: {
          slug: input.slug,
          name: input.name,
          tagline: input.tagline === undefined ? undefined : input.tagline,
          description:
            input.description === undefined ? undefined : input.description,
          panelTone:
            input.panelTone === undefined ? undefined : input.panelTone,
          sortOrder: input.sortOrder,
        },
      });

      await recordCatalogAudit(tx, {
        type: AuditEventType.CATALOG_CATEGORY_CHANGED,
        actorUserId: input.actorUserId,
        metadata: {
          action: "update",
          categoryId: updated.id,
          slug: updated.slug,
        },
      });

      return toCatalogCategoryDto(updated);
    });
  } catch (error) {
    if (error instanceof CatalogDomainError) {
      throw error;
    }
    if (isUniqueConstraintError(error)) {
      throw new CatalogDomainError(
        "CONFLICT",
        "A category with this slug already exists.",
      );
    }
    throw error;
  }
}

export async function deactivateCategory(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogCategoryDto> {
  const input = parseOrThrow(activationSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.category.findUnique({
      where: { id: input.categoryId },
    });
    if (!existing) {
      throw new CatalogDomainError("NOT_FOUND", "Category not found.");
    }

    const updated = await tx.category.update({
      where: { id: existing.id },
      data: { isActive: false },
    });

    await recordCatalogAudit(tx, {
      type: AuditEventType.CATALOG_CATEGORY_CHANGED,
      actorUserId: input.actorUserId,
      metadata: {
        action: "deactivate",
        categoryId: updated.id,
        slug: updated.slug,
      },
    });

    return toCatalogCategoryDto(updated);
  });
}

export async function activateCategory(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogCategoryDto> {
  const input = parseOrThrow(activationSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.category.findUnique({
      where: { id: input.categoryId },
    });
    if (!existing) {
      throw new CatalogDomainError("NOT_FOUND", "Category not found.");
    }

    const updated = await tx.category.update({
      where: { id: existing.id },
      data: { isActive: true },
    });

    await recordCatalogAudit(tx, {
      type: AuditEventType.CATALOG_CATEGORY_CHANGED,
      actorUserId: input.actorUserId,
      metadata: {
        action: "activate",
        categoryId: updated.id,
        slug: updated.slug,
      },
    });

    return toCatalogCategoryDto(updated);
  });
}

export async function getCategoryById(
  prisma: PrismaClient,
  categoryId: string,
): Promise<CatalogCategoryDto | null> {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
  });
  return category ? toCatalogCategoryDto(category) : null;
}

export async function listCategories(
  prisma: PrismaClient,
  options: { includeInactive?: boolean } = {},
): Promise<CatalogCategoryDto[]> {
  const categories = await prisma.category.findMany({
    where: options.includeInactive ? undefined : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return categories.map(toCatalogCategoryDto);
}
