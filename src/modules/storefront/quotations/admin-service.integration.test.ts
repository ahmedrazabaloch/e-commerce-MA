import { randomBytes } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { SessionKind, type PrismaClient } from "@/generated/prisma/client";
import { createProduct } from "@/modules/catalog/products/product-service";
import { publishProduct } from "@/modules/catalog/products/product-lifecycle";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";
import { createCategory } from "@/modules/catalog/taxonomy/category-service";
import { createFabricCode } from "@/modules/catalog/taxonomy/fabric-service";
import { ROLE_SUPER_ADMIN } from "@/modules/identity/constants";
import { seedRolesAndPermissions } from "@/modules/identity/rbac/seed-roles-and-permissions";
import { createAuthSessionControl } from "@/modules/identity/session/session-control";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import { sendMail } from "@/modules/identity/mail/mailer";
import {
  adminAcceptQuotationInquiry,
  adminRejectQuotationInquiry,
  adminRespondQuotationInquiry,
  createPendingQuotationFixture,
} from "@/modules/storefront/quotations/admin-service";
import { QuotationDomainError } from "@/modules/storefront/quotations/errors";

vi.mock("@/modules/identity/mail/mailer", async () => {
  const actual = await vi.importActual<
    typeof import("@/modules/identity/mail/mailer")
  >("@/modules/identity/mail/mailer");
  return {
    ...actual,
    sendMail: vi.fn(),
  };
});

describe("quotation admin-service (isolated integration)", () => {
  let prisma: PrismaClient;
  let actorUserId: string;
  let claims: { sub: string; sid: string; typ: "session" };
  let product: { id: string; slug: string; name: string };

  beforeAll(async () => {
    const created = await createIntegrationTestPrismaClient();
    prisma = created.prisma;
    await seedRolesAndPermissions(prisma);
  }, 120_000);

  afterAll(async () => {
    await resetCatalogIntegrationFixtures(prisma);
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.mocked(sendMail).mockReset();
    vi.mocked(sendMail).mockResolvedValue(undefined);
    await resetCatalogIntegrationFixtures(prisma);
    await resetIdentityIntegrationFixtures(prisma);
    await seedRolesAndPermissions(prisma);

    const user = await prisma.user.create({
      data: {
        email: `quote-actor-${randomBytes(3).toString("hex")}@example.com`,
        emailVerified: new Date(),
        name: "Quotation Actor",
      },
    });
    actorUserId = user.id;
    const role = await prisma.role.findUniqueOrThrow({
      where: { name: ROLE_SUPER_ADMIN },
    });
    await prisma.userRole.create({
      data: { userId: user.id, roleId: role.id },
    });
    await prisma.staffProfile.create({
      data: { userId: user.id, isActive: true },
    });
    await prisma.staffMfa.create({
      data: {
        userId: user.id,
        secretCiphertext: "ciphertext",
        secretNonce: "nonce",
        secretAuthTag: "tag",
        keyVersion: 1,
        verifiedAt: new Date(),
      },
    });
    const control = await createAuthSessionControl(prisma, {
      userId: user.id,
      kind: SessionKind.STAFF,
    });
    claims = { sub: user.id, sid: control.id, typ: "session" };

    const category = await createCategory(prisma, {
      slug: `qcat-${randomBytes(3).toString("hex")}`,
      name: "Quote Cat",
      sortOrder: 1,
      actorUserId,
    });
    const fabric = await createFabricCode(prisma, {
      code: `QF${randomBytes(2).toString("hex")}`,
      name: "Organza",
      actorUserId,
    });
    const created = await createProduct(prisma, {
      slug: `qprod-${randomBytes(3).toString("hex")}`,
      name: "Admin Quote Piece",
      description: "Admin quotation fixture",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind: "QUOTATION",
      pricePaisa: null,
      availability: "AVAILABLE",
      sizes: ["M"],
      actorUserId,
    });
    await publishProduct(prisma, {
      productId: created.id,
      actorUserId,
    });
    product = {
      id: created.id,
      slug: created.slug,
      name: created.name,
    };
  });

  it("responds to PENDING, audits actor, and emails after commit", async () => {
    const pending = await createPendingQuotationFixture(prisma, product);

    const result = await adminRespondQuotationInquiry(prisma, claims, {
      inquiryId: pending.id,
      adminResponse: "We can prepare a custom quotation.",
      adminNote: "Internal follow-up needed",
    });

    expect(result.inquiry.status).toBe("RESPONDED");
    expect(result.inquiry.adminResponse).toMatch(/custom quotation/i);
    expect(result.emailDeliveryWarning).toBeNull();
    expect(vi.mocked(sendMail)).toHaveBeenCalledOnce();

    const audit = await prisma.auditEvent.findFirst({
      where: {
        type: "QUOTATION_INQUIRY_RESPONDED",
        actorUserId,
        metadata: { path: ["quotationInquiryId"], equals: pending.id },
      },
    });
    expect(audit).not.toBeNull();
  });

  it("accepts only from RESPONDED and rejects invalid transitions", async () => {
    const pending = await createPendingQuotationFixture(prisma, product);

    await expect(
      adminAcceptQuotationInquiry(prisma, claims, {
        inquiryId: pending.id,
        skipEmail: true,
      }),
    ).rejects.toMatchObject({ code: "INVALID_TRANSITION" });

    await adminRespondQuotationInquiry(prisma, claims, {
      inquiryId: pending.id,
      adminResponse: "Quote details shared.",
      skipEmail: true,
    });

    const accepted = await adminAcceptQuotationInquiry(prisma, claims, {
      inquiryId: pending.id,
      skipEmail: true,
    });
    expect(accepted.inquiry.status).toBe("ACCEPTED");

    await expect(
      adminRejectQuotationInquiry(prisma, claims, {
        inquiryId: pending.id,
        skipEmail: true,
      }),
    ).rejects.toBeInstanceOf(QuotationDomainError);
  });

  it("rejects from PENDING without requiring a prior response", async () => {
    const pending = await createPendingQuotationFixture(prisma, product);

    const rejected = await adminRejectQuotationInquiry(prisma, claims, {
      inquiryId: pending.id,
      adminResponse: "Unable to quote this piece.",
      skipEmail: true,
    });

    expect(rejected.inquiry.status).toBe("REJECTED");
  });
});
