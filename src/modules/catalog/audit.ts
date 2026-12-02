import type { AuditEventType, Prisma } from "@/generated/prisma/client";

/**
 * Catalog audit helper. Metadata must never include secrets or credentials.
 */
export async function recordCatalogAudit(
  tx: Prisma.TransactionClient,
  input: {
    type: AuditEventType;
    actorUserId?: string | null;
    subjectUserId?: string | null;
    metadata?: Record<string, string | number | boolean | null>;
  },
): Promise<void> {
  await tx.auditEvent.create({
    data: {
      type: input.type,
      actorUserId: input.actorUserId ?? undefined,
      subjectUserId: input.subjectUserId ?? undefined,
      metadata: input.metadata ?? undefined,
    },
  });
}
