import type { AuditEventType, Prisma } from "@/generated/prisma/client";

/**
 * Appointment audit helper. Metadata must never include secrets, SMTP bodies,
 * or full customer PII beyond opaque ids / purpose / status codes.
 */
export async function recordAppointmentAudit(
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
