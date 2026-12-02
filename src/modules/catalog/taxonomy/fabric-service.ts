import { AuditEventType, type PrismaClient } from "@/generated/prisma/client";
import { recordCatalogAudit } from "@/modules/catalog/audit";
import { CatalogDomainError } from "@/modules/catalog/errors";
import { toCatalogFabricCodeDto } from "@/modules/catalog/mappers";
import { isUniqueConstraintError } from "@/modules/catalog/references";
import type { CatalogFabricCodeDto } from "@/modules/catalog/types";
import { fabricWriteSchema, parseOrThrow } from "@/modules/catalog/validation";
import { z } from "zod";

const updateFabricSchema = fabricWriteSchema
  .partial()
  .extend({
    fabricCodeId: z.string().min(1),
    actorUserId: z.string().min(1),
  })
  .refine(
    (value) =>
      value.code !== undefined ||
      value.name !== undefined ||
      value.description !== undefined,
    { message: "At least one fabric field must be updated." },
  );

const activationSchema = z.object({
  fabricCodeId: z.string().min(1),
  actorUserId: z.string().min(1),
});

/**
 * Fabric mutations assume prior staff authorization at the API boundary.
 * Hard-delete is intentionally not provided — deactivate instead.
 */
export async function createFabricCode(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogFabricCodeDto> {
  const input = parseOrThrow(fabricWriteSchema, rawInput);

  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.fabricCode.create({
        data: {
          code: input.code,
          name: input.name ?? input.code,
          description: input.description ?? null,
          isActive: true,
        },
      });

      await recordCatalogAudit(tx, {
        type: AuditEventType.CATALOG_FABRIC_CHANGED,
        actorUserId: input.actorUserId,
        metadata: {
          action: "create",
          fabricCodeId: created.id,
          code: created.code,
        },
      });

      return toCatalogFabricCodeDto(created);
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new CatalogDomainError(
        "CONFLICT",
        "A fabric code with this code already exists.",
      );
    }
    throw error;
  }
}

export async function updateFabricCode(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogFabricCodeDto> {
  const input = parseOrThrow(updateFabricSchema, rawInput);

  try {
    return await prisma.$transaction(async (tx) => {
      const existing = await tx.fabricCode.findUnique({
        where: { id: input.fabricCodeId },
      });
      if (!existing) {
        throw new CatalogDomainError("NOT_FOUND", "Fabric code not found.");
      }

      const updated = await tx.fabricCode.update({
        where: { id: existing.id },
        data: {
          code: input.code,
          name: input.name === undefined ? undefined : input.name,
          description:
            input.description === undefined ? undefined : input.description,
        },
      });

      await recordCatalogAudit(tx, {
        type: AuditEventType.CATALOG_FABRIC_CHANGED,
        actorUserId: input.actorUserId,
        metadata: {
          action: "update",
          fabricCodeId: updated.id,
          code: updated.code,
        },
      });

      return toCatalogFabricCodeDto(updated);
    });
  } catch (error) {
    if (error instanceof CatalogDomainError) {
      throw error;
    }
    if (isUniqueConstraintError(error)) {
      throw new CatalogDomainError(
        "CONFLICT",
        "A fabric code with this code already exists.",
      );
    }
    throw error;
  }
}

export async function deactivateFabricCode(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogFabricCodeDto> {
  const input = parseOrThrow(activationSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.fabricCode.findUnique({
      where: { id: input.fabricCodeId },
    });
    if (!existing) {
      throw new CatalogDomainError("NOT_FOUND", "Fabric code not found.");
    }

    const updated = await tx.fabricCode.update({
      where: { id: existing.id },
      data: { isActive: false },
    });

    await recordCatalogAudit(tx, {
      type: AuditEventType.CATALOG_FABRIC_CHANGED,
      actorUserId: input.actorUserId,
      metadata: {
        action: "deactivate",
        fabricCodeId: updated.id,
        code: updated.code,
      },
    });

    return toCatalogFabricCodeDto(updated);
  });
}

export async function activateFabricCode(
  prisma: PrismaClient,
  rawInput: unknown,
): Promise<CatalogFabricCodeDto> {
  const input = parseOrThrow(activationSchema, rawInput);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.fabricCode.findUnique({
      where: { id: input.fabricCodeId },
    });
    if (!existing) {
      throw new CatalogDomainError("NOT_FOUND", "Fabric code not found.");
    }

    const updated = await tx.fabricCode.update({
      where: { id: existing.id },
      data: { isActive: true },
    });

    await recordCatalogAudit(tx, {
      type: AuditEventType.CATALOG_FABRIC_CHANGED,
      actorUserId: input.actorUserId,
      metadata: {
        action: "activate",
        fabricCodeId: updated.id,
        code: updated.code,
      },
    });

    return toCatalogFabricCodeDto(updated);
  });
}

export async function getFabricCodeById(
  prisma: PrismaClient,
  fabricCodeId: string,
): Promise<CatalogFabricCodeDto | null> {
  const fabric = await prisma.fabricCode.findUnique({
    where: { id: fabricCodeId },
  });
  return fabric ? toCatalogFabricCodeDto(fabric) : null;
}

export async function listFabricCodes(
  prisma: PrismaClient,
  options: { includeInactive?: boolean } = {},
): Promise<CatalogFabricCodeDto[]> {
  const fabrics = await prisma.fabricCode.findMany({
    where: options.includeInactive ? undefined : { isActive: true },
    orderBy: [{ code: "asc" }],
  });
  return fabrics.map(toCatalogFabricCodeDto);
}
