import type { PrismaClient } from "@/generated/prisma/client";
import { AuditEventType } from "@/generated/prisma/client";
import {
  BOOTSTRAP_STATE_ID,
  ROLE_SUPER_ADMIN,
} from "@/modules/identity/constants";
import { withBootstrapLock } from "@/modules/identity/crypto/advisory-lock";
import { timingSafeEqualString } from "@/modules/identity/crypto/password";
import { parseEnv } from "@/lib/env";

export class BootstrapError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BootstrapError";
  }
}

export interface BootstrapSuperAdminInput {
  targetEmail: string;
  bootstrapSecret: string;
  actorNote?: string;
}

/**
 * One-time Super Admin bootstrap (private operator procedure).
 * Uses a transaction-level advisory lock + BootstrapState singleton.
 */
export async function bootstrapSuperAdmin(
  prisma: PrismaClient,
  input: BootstrapSuperAdminInput,
): Promise<{ userId: string }> {
  const env = parseEnv();
  const expectedSecret = env.BOOTSTRAP_SECRET;

  if (!expectedSecret) {
    throw new BootstrapError(
      "BOOTSTRAP_SECRET is not configured; bootstrap is disabled.",
    );
  }

  if (!timingSafeEqualString(input.bootstrapSecret, expectedSecret)) {
    throw new BootstrapError("Invalid bootstrap secret.");
  }

  const email = input.targetEmail.normalize("NFKC").toLowerCase().trim();

  return withBootstrapLock(prisma, async (tx) => {
    const existingState = await tx.bootstrapState.findUnique({
      where: { id: BOOTSTRAP_STATE_ID },
    });
    if (existingState) {
      throw new BootstrapError("Super Admin bootstrap already completed.");
    }

    const existingSuperAdmins = await tx.userRole.count({
      where: { role: { name: ROLE_SUPER_ADMIN } },
    });
    if (existingSuperAdmins > 0) {
      throw new BootstrapError(
        "A Super Admin already exists; bootstrap is blocked.",
      );
    }

    const user = await tx.user.findUnique({ where: { email } });
    if (!user) {
      throw new BootstrapError(
        "Target user not found. Bootstrap requires an existing verified user.",
      );
    }

    if (user.emailVerified === null) {
      throw new BootstrapError(
        "Target user email must be verified before Super Admin bootstrap.",
      );
    }

    const role = await tx.role.findUnique({
      where: { name: ROLE_SUPER_ADMIN },
    });
    if (!role) {
      throw new BootstrapError(
        "SUPER_ADMIN role is missing. Run role seed before bootstrap.",
      );
    }

    await tx.userRole.upsert({
      where: {
        userId_roleId: { userId: user.id, roleId: role.id },
      },
      create: { userId: user.id, roleId: role.id },
      update: {},
    });

    await tx.staffProfile.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        isActive: true,
        invitedAt: new Date(),
      },
      update: {
        isActive: true,
        deactivatedAt: null,
      },
    });

    await tx.bootstrapState.create({
      data: {
        id: BOOTSTRAP_STATE_ID,
        subjectUserId: user.id,
        note: input.actorNote ?? "operator_bootstrap",
      },
    });

    await tx.auditEvent.create({
      data: {
        type: AuditEventType.SUPER_ADMIN_BOOTSTRAP,
        subjectUserId: user.id,
        metadata: {
          email,
          note: input.actorNote ?? "operator_bootstrap",
        },
      },
    });

    return { userId: user.id };
  });
}
