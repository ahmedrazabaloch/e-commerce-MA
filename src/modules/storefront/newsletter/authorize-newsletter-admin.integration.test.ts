import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SessionKind, type PrismaClient } from "@/generated/prisma/client";
import {
  ROLE_CUSTOMER,
  ROLE_STAFF,
  ROLE_SUPER_ADMIN,
} from "@/modules/identity/constants";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import {
  adminExportNewsletterSubscribersCsv,
  adminListNewsletterSubscribers,
} from "@/modules/storefront/newsletter/admin-service";
import { authorizeNewsletterAdmin } from "@/modules/storefront/newsletter/authorize-newsletter-admin";
import { hashNewsletterUnsubscribeToken } from "@/modules/storefront/newsletter/tokens";

const runIntegration = Boolean(process.env.INTEGRATION_TEST_DATABASE_URL);

describe.skipIf(!runIntegration)(
  "authorizeNewsletterAdmin / CSV (isolated integration)",
  () => {
    let prisma: PrismaClient;

    beforeAll(async () => {
      const created = await createIntegrationTestPrismaClient();
      prisma = created.prisma;
      await seedRolesAndPermissions(prisma);
    }, 120_000);

    afterAll(async () => {
      await resetIdentityIntegrationFixtures(prisma);
      await prisma.$disconnect();
    });

    beforeEach(async () => {
      await resetIdentityIntegrationFixtures(prisma);
      await seedRolesAndPermissions(prisma);
      await prisma.newsletterSubscriber.deleteMany({});
      const staffRole = await prisma.role.findUnique({
        where: { name: ROLE_STAFF },
      });
      if (staffRole) {
        await prisma.rolePermission.deleteMany({
          where: { roleId: staffRole.id },
        });
      }
    });

    async function createUser(emailPrefix: string) {
      return prisma.user.create({
        data: {
          email: `${emailPrefix}-${randomBytes(4).toString("hex")}@news-admin.test`,
          emailVerified: new Date(),
          name: emailPrefix,
        },
      });
    }

    async function assignRole(userId: string, roleName: string) {
      const role = await prisma.role.findUniqueOrThrow({
        where: { name: roleName },
      });
      await prisma.userRole.create({ data: { userId, roleId: role.id } });
    }

    async function createVerifiedStaffMfa(userId: string) {
      await prisma.staffProfile.create({
        data: { userId, isActive: true },
      });
      await prisma.staffMfa.create({
        data: {
          userId,
          secretCiphertext: "ciphertext",
          secretNonce: "nonce",
          secretAuthTag: "tag",
          keyVersion: 1,
          verifiedAt: new Date(),
        },
      });
    }

    async function staffClaims(userId: string) {
      const control = await createAuthSessionControl(prisma, {
        userId,
        kind: SessionKind.STAFF,
      });
      return { sub: userId, sid: control.id, typ: "session" as const };
    }

    it("allows SUPER_ADMIN with seeded admin.newsletter.manage", async () => {
      const user = await createUser("super-admin");
      await assignRole(user.id, ROLE_SUPER_ADMIN);
      await createVerifiedStaffMfa(user.id);
      const claims = await staffClaims(user.id);

      await expect(
        authorizeNewsletterAdmin(prisma, claims),
      ).resolves.toMatchObject({ actorUserId: user.id });

      await expect(
        adminListNewsletterSubscribers(prisma, claims, {
          status: "ALL",
          take: 10,
          skip: 0,
        }),
      ).resolves.toEqual([]);
    });

    it("denies STAFF without newsletter permission for list and CSV", async () => {
      const user = await createUser("staff-none");
      await assignRole(user.id, ROLE_STAFF);
      await createVerifiedStaffMfa(user.id);
      const claims = await staffClaims(user.id);

      await expect(
        authorizeNewsletterAdmin(prisma, claims),
      ).rejects.toBeInstanceOf(AuthorizationError);
      await expect(
        adminListNewsletterSubscribers(prisma, claims, {
          status: "ALL",
          take: 10,
          skip: 0,
        }),
      ).rejects.toBeInstanceOf(AuthorizationError);
      await expect(
        adminExportNewsletterSubscribersCsv(prisma, claims),
      ).rejects.toBeInstanceOf(AuthorizationError);
    });

    it("denies CUSTOMER for CSV export", async () => {
      const user = await createUser("customer");
      await assignRole(user.id, ROLE_CUSTOMER);
      const control = await createAuthSessionControl(prisma, {
        userId: user.id,
        kind: SessionKind.CUSTOMER,
      });
      const claims = {
        sub: user.id,
        sid: control.id,
        typ: "session" as const,
      };

      await expect(
        adminExportNewsletterSubscribersCsv(prisma, claims),
      ).rejects.toBeInstanceOf(AuthorizationError);
    });

    it("exports CSV with formula neutralization for authorized SUPER_ADMIN", async () => {
      const user = await createUser("csv-admin");
      await assignRole(user.id, ROLE_SUPER_ADMIN);
      await createVerifiedStaffMfa(user.id);
      const claims = await staffClaims(user.id);

      await prisma.newsletterSubscriber.create({
        data: {
          email: "safe@example.com",
          status: "ACTIVE",
          source: '=HYPERLINK("http://evil")',
          unsubscribeTokenHash:
            hashNewsletterUnsubscribeToken(generateDisposable()),
        },
      });

      const csv = await adminExportNewsletterSubscribersCsv(prisma, claims);
      expect(csv.startsWith("email,status,subscribedAt,")).toBe(true);
      expect(csv).toContain("safe@example.com");
      expect(csv).toContain("'=HYPERLINK(");
    });
  },
);

function generateDisposable(): string {
  return randomBytes(24).toString("base64url");
}
