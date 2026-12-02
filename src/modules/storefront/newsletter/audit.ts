import type { AuditEventType, Prisma } from "@/generated/prisma/client";

/**
 * Newsletter audit helper. Metadata must never include secrets, raw unsubscribe
 * tokens, SMTP bodies, or unnecessary PII beyond opaque ids / status codes.
 */
export async function recordNewsletterAudit(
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
