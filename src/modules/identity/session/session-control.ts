import type { PrismaClient } from "@/generated/prisma/client";
import { SessionKind } from "@/generated/prisma/client";
import {
  CUSTOMER_SESSION_ABSOLUTE_MS,
  STAFF_SESSION_ABSOLUTE_MS,
  STAFF_SESSION_IDLE_MS,
} from "@/modules/identity/constants";

export class SessionControlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SessionControlError";
  }
}

export async function createAuthSessionControl(
  prisma: PrismaClient,
  params: {
    userId: string;
    kind: SessionKind;
  },
): Promise<{ id: string; absoluteExpiresAt: Date }> {
  const absoluteMs =
    params.kind === SessionKind.STAFF
      ? STAFF_SESSION_ABSOLUTE_MS
      : CUSTOMER_SESSION_ABSOLUTE_MS;

  const absoluteExpiresAt = new Date(Date.now() + absoluteMs);

  const row = await prisma.authSessionControl.create({
    data: {
      userId: params.userId,
      kind: params.kind,
      absoluteExpiresAt,
      lastActivityAt: new Date(),
    },
  });

  return { id: row.id, absoluteExpiresAt: row.absoluteExpiresAt };
}

export async function assertAuthSessionControlActive(
  prisma: PrismaClient,
  sessionControlId: string,
  options?: { touchActivity?: boolean },
): Promise<{
  id: string;
  userId: string;
  kind: SessionKind;
}> {
  const row = await prisma.authSessionControl.findUnique({
    where: { id: sessionControlId },
  });

  if (!row) {
    throw new SessionControlError("Session control record not found.");
  }

  if (row.revokedAt !== null) {
    throw new SessionControlError("Session has been revoked.");
  }

  if (row.absoluteExpiresAt.getTime() <= Date.now()) {
    throw new SessionControlError("Session absolute lifetime expired.");
  }

  if (row.kind === SessionKind.STAFF) {
    const idleDeadline = row.lastActivityAt.getTime() + STAFF_SESSION_IDLE_MS;
    if (idleDeadline <= Date.now()) {
      throw new SessionControlError("Staff session idle timeout exceeded.");
    }
  }

  if (options?.touchActivity) {
    await prisma.authSessionControl.update({
      where: { id: row.id },
      data: { lastActivityAt: new Date() },
    });
  }

  return { id: row.id, userId: row.userId, kind: row.kind };
}

export async function revokeAuthSessionControl(
  prisma: PrismaClient,
  sessionControlId: string,
  reason: string,
): Promise<void> {
  await prisma.authSessionControl.updateMany({
    where: { id: sessionControlId, revokedAt: null },
    data: { revokedAt: new Date(), revokeReason: reason },
  });
}

export async function revokeAllUserSessions(
  prisma: PrismaClient,
  userId: string,
  reason: string,
): Promise<number> {
  const result = await prisma.authSessionControl.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date(), revokeReason: reason },
  });
  return result.count;
}
