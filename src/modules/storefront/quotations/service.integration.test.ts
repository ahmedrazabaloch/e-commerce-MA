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
import type { PrismaClient } from "@/generated/prisma/client";
import { createProduct } from "@/modules/catalog/products/product-service";
import { publishProduct } from "@/modules/catalog/products/product-lifecycle";
import { resetCatalogIntegrationFixtures } from "@/modules/catalog/testing/reset-catalog-fixtures";
import { createCategory } from "@/modules/catalog/taxonomy/category-service";
import { createFabricCode } from "@/modules/catalog/taxonomy/fabric-service";
import {
  createIntegrationTestPrismaClient,
  resetIdentityIntegrationFixtures,
} from "@/modules/identity/testing/integration-test-database";
import {
  MailConfigurationError,
  sendMail,
} from "@/modules/identity/mail/mailer";
import { createQuotationInquiry } from "@/modules/storefront/quotations/service";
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

describe("createQuotationInquiry (isolated integration)", () => {
  let prisma: PrismaClient;
  let actorUserId: string;

  beforeAll(async () => {
    const created = await createIntegrationTestPrismaClient();
    prisma = created.prisma;
  }, 120_000);

  afterAll(async () => {
    await resetCatalogIntegrationFixtures(prisma);
    await prisma.user.deleteMany({
      where: { email: { endsWith: "@quotation-service.test" } },
    });
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.mocked(sendMail).mockReset();
    vi.mocked(sendMail).mockResolvedValue(undefined);
    await resetCatalogIntegrationFixtures(prisma);
    await resetIdentityIntegrationFixtures(prisma);
    const actor = await prisma.user.create({
      data: {
        email: `actor-${randomBytes(4).toString("hex")}@quotation-service.test`,
        name: "Quotation Actor",
      },
    });
    actorUserId = actor.id;
  });

  async function seedPublishedQuotation(options?: {
    sizes?: string[];
    pricingKind?: "FIXED" | "QUOTATION";
    slug?: string;
  }) {
    const slug = options?.slug ?? `quote-${randomBytes(3).toString("hex")}`;
    const category = await createCategory(prisma, {
      slug: `cat-${randomBytes(3).toString("hex")}`,
      name: "Quotation Category",
      sortOrder: 1,
      actorUserId,
    });
    const fabric = await createFabricCode(prisma, {
      code: `Q${randomBytes(2).toString("hex")}`,
      name: "Silk organza",
      actorUserId,
    });
    const pricingKind = options?.pricingKind ?? "QUOTATION";
    const product = await createProduct(prisma, {
      slug,
      name: "Quotation Piece",
      description: "For inquiry tests",
      categoryId: category.id,
      fabricCodeId: fabric.id,
      pricingKind,
      pricePaisa: pricingKind === "FIXED" ? "250000" : null,
      availability: "AVAILABLE",
      sizes: options?.sizes ?? ["S", "M"],
      actorUserId,
    });
    await publishProduct(prisma, { productId: product.id, actorUserId });
    return { product, fabric };
  }

  function baseInput(
    productSlug: string,
    overrides: Record<string, unknown> = {},
  ) {
    return {
      idempotencyKey: `idem-${crypto.randomUUID().replace(/-/g, "")}`,
      productSlug,
      selectedSize: "M",
      customerName: "Ayesha Khan",
      email: "ayesha.quote@example.com",
      phone: "+92 300 1234567",
      message: "Please quote this piece.",
      clientIp: "198.51.100.40",
      ...overrides,
    };
  }

  it("persists a PENDING inquiry for published QUOTATION products", async () => {
    const { product } = await seedPublishedQuotation();

    const result = await createQuotationInquiry(
      prisma,
      baseInput(product.slug),
      {
        envSource: {
          EMAIL_FROM: "Mehmooda Aftab <noreply@example.com>",
          QUOTE_NOTIFY_EMAIL: "quotations@example.com",
          SMTP_HOST: "smtp.example.com",
          SMTP_PORT: "465",
          SMTP_USER: "user",
          SMTP_PASSWORD: "pass",
        },
      },
    );

    expect(result.status).toBe("PENDING");
    expect(result.reusedExisting).toBe(false);
    expect(result.customerAckEmailStatus).toBe("SENT");
    expect(result.businessNotifyEmailStatus).toBe("SENT");

    const row = await prisma.quotationInquiry.findUniqueOrThrow({
      where: { id: result.id },
    });
    expect(row.status).toBe("PENDING");
    expect(row.productId).toBe(product.id);
    expect(row.selectedSize).toBe("M");
    expect(row.reviewedAt).toBeNull();
    expect(vi.mocked(sendMail)).toHaveBeenCalledTimes(2);

    const audit = await prisma.auditEvent.findFirst({
      where: {
        type: "QUOTATION_INQUIRY_CREATED",
        metadata: { path: ["quotationInquiryId"], equals: row.id },
      },
    });
    expect(audit).not.toBeNull();
  });

  it("rejects FIXED and unpublished products", async () => {
    const { product: fixed } = await seedPublishedQuotation({
      pricingKind: "FIXED",
      slug: `fixed-${randomBytes(2).toString("hex")}`,
    });

    await expect(
      createQuotationInquiry(prisma, baseInput(fixed.slug), {
        skipEmails: true,
      }),
    ).rejects.toBeInstanceOf(QuotationDomainError);

    await expect(
      createQuotationInquiry(prisma, baseInput("missing-slug"), {
        skipEmails: true,
      }),
    ).rejects.toBeInstanceOf(QuotationDomainError);

    expect(await prisma.quotationInquiry.count()).toBe(0);
  });

  it("rejects forged sizes and keeps the row when SMTP fails", async () => {
    const { product } = await seedPublishedQuotation({ sizes: ["S", "M"] });

    await expect(
      createQuotationInquiry(
        prisma,
        baseInput(product.slug, { selectedSize: "XXL" }),
        { skipEmails: true },
      ),
    ).rejects.toThrow(/size/i);

    vi.mocked(sendMail).mockRejectedValue(
      new MailConfigurationError("smtp missing"),
    );

    const result = await createQuotationInquiry(
      prisma,
      baseInput(product.slug),
      {
        envSource: {
          EMAIL_FROM: "noreply@example.com",
          QUOTE_NOTIFY_EMAIL: "quotations@example.com",
        },
      },
    );

    expect(result.status).toBe("PENDING");
    expect(result.customerAckEmailStatus).toBe("SKIPPED");
    expect(await prisma.quotationInquiry.count()).toBe(1);
  });

  it("reuses the same idempotency key without creating duplicates", async () => {
    const { product } = await seedPublishedQuotation();
    const input = baseInput(product.slug, {
      idempotencyKey: "same-key-12345678",
    });

    const first = await createQuotationInquiry(prisma, input, {
      skipEmails: true,
    });
    const second = await createQuotationInquiry(prisma, input, {
      skipEmails: true,
    });

    expect(second.id).toBe(first.id);
    expect(second.reusedExisting).toBe(true);
    expect(await prisma.quotationInquiry.count()).toBe(1);
  });
});
