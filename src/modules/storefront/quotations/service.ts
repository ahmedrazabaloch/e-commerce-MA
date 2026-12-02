import type {
  PrismaClient,
  QuotationEmailDeliveryStatus,
  QuotationInquiry,
} from "@/generated/prisma/client";
import { getPublishedProductBySlug } from "@/modules/catalog/products/published-catalog";
import { consumeRateLimit } from "@/modules/identity/rate-limit";
import { recordQuotationAudit } from "@/modules/storefront/quotations/audit";
import {
  QUOTATION_EMAIL_RATE_LIMIT,
  QUOTATION_EMAIL_RATE_WINDOW_MS,
  QUOTATION_IP_RATE_LIMIT,
  QUOTATION_IP_RATE_WINDOW_MS,
} from "@/modules/storefront/quotations/constants";
import {
  sendBusinessQuotationNotification,
  sendCustomerQuotationAcknowledgement,
  type QuotationEmailPayload,
} from "@/modules/storefront/quotations/emails";
import { QuotationDomainError } from "@/modules/storefront/quotations/errors";
import {
  parseCreateQuotationInquiryInput,
  type CreateQuotationInquiryInput,
} from "@/modules/storefront/quotations/validation";

export type CreateQuotationInquiryResult = {
  id: string;
  status: "PENDING";
  reusedExisting: boolean;
  customerAckEmailStatus: QuotationEmailDeliveryStatus;
  businessNotifyEmailStatus: QuotationEmailDeliveryStatus;
};

function toEmailPayload(row: QuotationInquiry): QuotationEmailPayload {
  return {
    inquiryId: row.id,
    customerName: row.customerName,
    email: row.email,
    phone: row.phone,
    productName: row.productName,
    productSlug: row.productSlug,
    fabricCode: row.fabricCode,
    fabricName: row.fabricName,
    selectedSize: row.selectedSize,
    message: row.message,
  };
}

function assertSelectedSize(
  sizes: string[],
  selectedSize: string | null,
): string | null {
  if (sizes.length === 0) {
    if (selectedSize) {
      throw new QuotationDomainError(
        "VALIDATION",
        "This piece does not offer selectable sizes.",
      );
    }
    return null;
  }

  if (!selectedSize) {
    throw new QuotationDomainError(
      "VALIDATION",
      "Please select an available size.",
    );
  }

  if (!sizes.includes(selectedSize)) {
    throw new QuotationDomainError(
      "VALIDATION",
      "Selected size is not available for this piece.",
    );
  }

  return selectedSize;
}

async function applyRateLimits(
  prisma: PrismaClient,
  input: CreateQuotationInquiryInput,
): Promise<void> {
  await consumeRateLimit(prisma, {
    bucketKey: `quotation-req:email:${input.email}`,
    limit: QUOTATION_EMAIL_RATE_LIMIT,
    windowMs: QUOTATION_EMAIL_RATE_WINDOW_MS,
  });

  if (input.clientIp) {
    await consumeRateLimit(prisma, {
      bucketKey: `quotation-req:ip:${input.clientIp}`,
      limit: QUOTATION_IP_RATE_LIMIT,
      windowMs: QUOTATION_IP_RATE_WINDOW_MS,
    });
  }
}

async function persistEmailDelivery(
  prisma: PrismaClient,
  inquiryId: string,
  channel: "customer" | "business",
  result: {
    status: QuotationEmailDeliveryStatus;
    errorCode?: string | null;
  },
): Promise<void> {
  if (channel === "customer") {
    await prisma.quotationInquiry.update({
      where: { id: inquiryId },
      data: {
        customerAckEmailStatus: result.status,
        customerAckEmailErrorCode: result.errorCode ?? null,
      },
    });
    return;
  }

  await prisma.quotationInquiry.update({
    where: { id: inquiryId },
    data: {
      businessNotifyEmailStatus: result.status,
      businessNotifyEmailErrorCode: result.errorCode ?? null,
    },
  });
}

/**
 * Creates a PENDING quotation inquiry for a published QUOTATION product,
 * then attempts notification emails. SMTP failures never roll back the row.
 */
export async function createQuotationInquiry(
  prisma: PrismaClient,
  rawInput: unknown,
  options?: {
    envSource?: NodeJS.ProcessEnv | Record<string, string | undefined>;
    skipEmails?: boolean;
  },
): Promise<CreateQuotationInquiryResult> {
  const input = parseCreateQuotationInquiryInput(rawInput);

  const existing = await prisma.quotationInquiry.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });

  if (existing) {
    return {
      id: existing.id,
      status: "PENDING",
      reusedExisting: true,
      customerAckEmailStatus: existing.customerAckEmailStatus,
      businessNotifyEmailStatus: existing.businessNotifyEmailStatus,
    };
  }

  const product = await getPublishedProductBySlug(prisma, input.productSlug);
  if (!product) {
    throw new QuotationDomainError(
      "VALIDATION",
      "This piece is not available for quotation.",
    );
  }

  if (product.pricingKind !== "QUOTATION") {
    throw new QuotationDomainError(
      "VALIDATION",
      "This piece is not available for quotation.",
    );
  }

  const selectedSize = assertSelectedSize(product.sizes, input.selectedSize);

  await applyRateLimits(prisma, input);

  let created: QuotationInquiry;
  try {
    created = await prisma.$transaction(async (tx) => {
      const row = await tx.quotationInquiry.create({
        data: {
          idempotencyKey: input.idempotencyKey,
          productId: product.id,
          productSlug: product.slug,
          productName: product.name,
          fabricCode: product.fabricCode?.code ?? null,
          fabricName: product.fabricCode?.name ?? null,
          selectedSize,
          customerName: input.customerName,
          email: input.email,
          phone: input.phone,
          message: input.message,
          status: "PENDING",
          customerAckEmailStatus: "PENDING",
          businessNotifyEmailStatus: "PENDING",
          statusNotifyEmailStatus: "PENDING",
        },
      });

      await recordQuotationAudit(tx, {
        type: "QUOTATION_INQUIRY_CREATED",
        metadata: {
          quotationInquiryId: row.id,
          productId: row.productId,
          productSlug: row.productSlug,
          status: row.status,
          hasSelectedSize: Boolean(row.selectedSize),
        },
      });

      return row;
    });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      const raced = await prisma.quotationInquiry.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (raced) {
        return {
          id: raced.id,
          status: "PENDING",
          reusedExisting: true,
          customerAckEmailStatus: raced.customerAckEmailStatus,
          businessNotifyEmailStatus: raced.businessNotifyEmailStatus,
        };
      }
    }
    throw error;
  }

  if (options?.skipEmails) {
    return {
      id: created.id,
      status: "PENDING",
      reusedExisting: false,
      customerAckEmailStatus: created.customerAckEmailStatus,
      businessNotifyEmailStatus: created.businessNotifyEmailStatus,
    };
  }

  const payload = toEmailPayload(created);
  const envSource = options?.envSource ?? process.env;

  const customerResult = await sendCustomerQuotationAcknowledgement(payload);
  await persistEmailDelivery(prisma, created.id, "customer", {
    status: customerResult.status,
    errorCode:
      customerResult.status === "SENT" ? null : customerResult.errorCode,
  });

  const businessResult = await sendBusinessQuotationNotification(
    payload,
    envSource,
  );
  await persistEmailDelivery(prisma, created.id, "business", {
    status: businessResult.status,
    errorCode:
      businessResult.status === "SENT" ? null : businessResult.errorCode,
  });

  return {
    id: created.id,
    status: "PENDING",
    reusedExisting: false,
    customerAckEmailStatus: customerResult.status,
    businessNotifyEmailStatus: businessResult.status,
  };
}
