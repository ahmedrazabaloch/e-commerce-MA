import type { AuditEventType, Prisma } from "@/generated/prisma/client";

/**
 * Homepage content audit helper. Metadata must never include secrets or credentials.
 */
export async function recordHomepageContentAudit(
  tx: Prisma.TransactionClient,
  input: {
    type: AuditEventType;
    actorUserId?: string | null;
    metadata?: Record<string, string | number | boolean | null>;
  },
): Promise<void> {
  await tx.auditEvent.create({
    data: {
      type: input.type,
      actorUserId: input.actorUserId ?? undefined,
      metadata: input.metadata ?? undefined,
    },
  });
}
