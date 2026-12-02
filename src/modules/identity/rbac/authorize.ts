import type { PrismaClient } from "@/generated/prisma/client";
import type { PrismaTransactionClient } from "@/modules/identity/crypto/advisory-lock";
import {
  MFA_PENDING_TYP,
  ROLE_CUSTOMER,
  ROLE_STAFF,
  ROLE_SUPER_ADMIN,
} from "@/modules/identity/constants";
import type { PermissionKey } from "@/modules/identity/rbac/permissions-catalog";
import { assertAuthSessionControlActive } from "@/modules/identity/session/session-control";

type RoleQueryClient = PrismaClient | PrismaTransactionClient;

export type AuthorizationErrorCode =
  | "UNAUTHENTICATED"
  | "MFA_PENDING"
  | "STAFF_SESSION_REQUIRED"
  | "PROFILE_INACTIVE"
  | "MFA_REQUIRED"
  | "PERMISSION_DENIED"
  | "FORBIDDEN";

export class AuthorizationError extends Error {
  readonly code: AuthorizationErrorCode;

  constructor(message: string, code: AuthorizationErrorCode = "FORBIDDEN") {
    super(message);
    this.name = "AuthorizationError";
    this.code = code;
  }
}

export interface SessionClaims {
  sub?: string | null;
  sid?: string | null;
  typ?: string | null;
  challengeId?: string | null;
}

export async function loadUserRoleNames(
  prisma: RoleQueryClient,
  userId: string,
): Promise<string[]> {
  const rows = await prisma.userRole.findMany({
    where: { userId },
    include: { role: true },
  });
  return rows.map((row) => row.role.name);
}

export async function loadUserPermissionKeys(
  prisma: PrismaClient,
  userId: string,
): Promise<Set<string>> {
  const rows = await prisma.userRole.findMany({
    where: { userId },
    include: {
      role: {
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      },
    },
  });

  const keys = new Set<string>();
  for (const userRole of rows) {
    for (const rp of userRole.role.rolePermissions) {
      keys.add(rp.permission.key);
    }
  }
  return keys;
}

export function isStaffRole(roleNames: string[]): boolean {
  return roleNames.includes(ROLE_STAFF) || roleNames.includes(ROLE_SUPER_ADMIN);
}

export function isMfaPendingClaims(claims: SessionClaims): boolean {
  return claims.typ === MFA_PENDING_TYP;
}

/**
 * Requires a full (non-MFA-pending) session with live AuthSessionControl.
 * Does not grant admin privileges by itself.
 */
export async function requireAuthenticatedSession(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<{ userId: string; sessionControlId: string }> {
  if (isMfaPendingClaims(claims)) {
    throw new AuthorizationError(
      "MFA challenge tokens cannot access authenticated resources.",
      "MFA_PENDING",
    );
  }

  if (!claims.sub || !claims.sid) {
    throw new AuthorizationError("Authentication required.", "UNAUTHENTICATED");
  }

  const control = await assertAuthSessionControlActive(prisma, claims.sid, {
    touchActivity: true,
  });

  if (control.userId !== claims.sub) {
    throw new AuthorizationError(
      "Session subject mismatch.",
      "UNAUTHENTICATED",
    );
  }

  return { userId: control.userId, sessionControlId: control.id };
}

export async function requireVerifiedCustomer(
  prisma: PrismaClient,
  claims: SessionClaims,
): Promise<{ userId: string }> {
  const { userId } = await requireAuthenticatedSession(prisma, claims);
  const user = await prisma.user.findUnique({ where: { id: userId } });

  if (!user) {
    throw new AuthorizationError("User not found.");
  }

  if (user.emailVerified === null) {
    throw new AuthorizationError("Email verification required.");
  }

  const roles = await loadUserRoleNames(prisma, userId);
  if (roles.includes(ROLE_CUSTOMER) || roles.length === 0) {
    return { userId };
  }

  return { userId };
}

/**
 * Staff/admin authorization: rejects MFA-pending tokens, requires STAFF session
 * control, active StaffProfile, and live RBAC permission from PostgreSQL.
 */
export async function requireStaffPermission(
  prisma: PrismaClient,
  claims: SessionClaims,
  permission: PermissionKey,
): Promise<{ userId: string; sessionControlId: string }> {
  if (isMfaPendingClaims(claims)) {
    throw new AuthorizationError(
      "MFA challenge tokens cannot access staff administration.",
      "MFA_PENDING",
    );
  }

  const { userId, sessionControlId } = await requireAuthenticatedSession(
    prisma,
    claims,
  );

  const control = await assertAuthSessionControlActive(
    prisma,
    sessionControlId,
  );
  if (control.kind !== "STAFF") {
    throw new AuthorizationError(
      "Staff session required.",
      "STAFF_SESSION_REQUIRED",
    );
  }

  const profile = await prisma.staffProfile.findUnique({ where: { userId } });
  if (!profile || !profile.isActive) {
    throw new AuthorizationError(
      "Active staff profile required.",
      "PROFILE_INACTIVE",
    );
  }

  const mfa = await prisma.staffMfa.findUnique({ where: { userId } });
  if (!mfa || mfa.verifiedAt === null) {
    throw new AuthorizationError(
      "Verified staff MFA enrollment required.",
      "MFA_REQUIRED",
    );
  }

  const permissions = await loadUserPermissionKeys(prisma, userId);
  if (!permissions.has(permission)) {
    throw new AuthorizationError(
      `Missing permission: ${permission}`,
      "PERMISSION_DENIED",
    );
  }

  return { userId, sessionControlId };
}
