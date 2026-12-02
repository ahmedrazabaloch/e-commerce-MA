import type {
  AuditEventType,
  PrismaClient,
  QuotationInquiry,
  QuotationInquiryStatus,
} from "@/generated/prisma/client";
import type { SessionClaims } from "@/modules/identity/rbac/authorize";
import { sanitizeEmailHeaderValue } from "@/modules/storefront/appointments/html";
import { recordQuotationAudit } from "@/modules/storefront/quotations/audit";
import { authorizeQuotationAdmin } from "@/modules/storefront/quotations/authorize-quotation-admin";
import {
  QUOTATION_ADMIN_NOTE_MAX,
  QUOTATION_ADMIN_RESPONSE_MAX,
} from "@/modules/storefront/quotations/constants";
import {
  toQuotationInquiryAdminDto,
  type QuotationInquiryAdminDto,
} from "@/modules/storefront/quotations/dto";
import { sendCustomerQuotationStatusNotification } from "@/modules/storefront/quotations/emails";
import { QuotationDomainError } from "@/modules/storefront/quotations/errors";

export type QuotationStatusFilter = QuotationInquiryStatus | "ALL";

export type AdminQuotationMutationResult = {
  inquiry: QuotationInquiryAdminDto;
  emailDeliveryWarning: string | null;
};

type TransitionTarget = "RESPONDED" | "ACCEPTED" | "REJECTED";

function normalizeAdminNote(raw: string | null | undefined): string | null {
  if (raw === undefined || raw === null) {
    return null;
  }
  const cleaned = sanitizeEmailHeaderValue(raw).slice(
    0,
    QUOTATION_ADMIN_NOTE_MAX,
  );
  return cleaned.length > 0 ? cleaned : null;
}

function normalizeAdminResponse(raw: string | null | undefined): string | null {
  if (raw === undefined || raw === null) {
    return null;
  }
  const cleaned = sanitizeEmailHeaderValue(raw).slice(
    0,
    QUOTATION_ADMIN_RESPONSE_MAX,
  );
  return cleaned.length > 0 ? cleaned : null;
}

function assertActor(actorUserId: string | undefined): string {
  if (!actorUserId) {
    throw new QuotationDomainError(
      "ACTOR_REQUIRED",
      "A verified staff actor is required.",
    );
  }
  return actorUserId;
}

function allowedFromStatuses(
  target: TransitionTarget,
): QuotationInquiryStatus[] {
  if (target === "RESPONDED") {
    return ["PENDING"];
  }
  if (target === "ACCEPTED") {
    return ["RESPONDED"];
  }
  // REJECTED
  return ["PENDING", "RESPONDED"];
}

function auditTypeFor(target: TransitionTarget): AuditEventType {
  if (target === "RESPONDED") {
    return "QUOTATION_INQUIRY_RESPONDED";
  }
  if (target === "ACCEPTED") {
    return "QUOTATION_INQUIRY_ACCEPTED";
  }
  return "QUOTATION_INQUIRY_REJECTED";
}

function emailWarningFor(result: {
  status: string;
  errorCode?: string;
}): string | null {
  if (result.status === "SENT") {
    return null;
  }
  if (result.status === "SKIPPED") {
    return "Status updated, but the customer notification email was skipped (SMTP is not configured).";
  }
  return "Status updated, but the customer notification email could not be delivered. The quotation status was kept.";
}

async function transitionQuotationStatus(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    inquiryId: string;
    target: TransitionTarget;
    adminNote?: string | null;
    adminResponse?: string | null;
    skipEmail?: boolean;
  },
): Promise<AdminQuotationMutationResult> {
  const { actorUserId } = await authorizeQuotationAdmin(prisma, claims);
  const actor = assertActor(actorUserId);
  const inquiryId = input.inquiryId.trim();
  if (!inquiryId) {
    throw new QuotationDomainError(
      "VALIDATION",
      "Quotation inquiry id is required.",
    );
  }

  const adminNote = normalizeAdminNote(input.adminNote);
  const adminResponse = normalizeAdminResponse(input.adminResponse);
  const fromStatuses = allowedFromStatuses(input.target);

  if (input.target === "RESPONDED" && !adminResponse) {
    throw new QuotationDomainError(
      "VALIDATION",
      "A customer-visible response is required when responding.",
    );
  }

  const existing = await prisma.quotationInquiry.findUnique({
    where: { id: inquiryId },
  });
  if (!existing) {
    throw new QuotationDomainError("NOT_FOUND", "Quotation inquiry not found.");
  }

  if (!fromStatuses.includes(existing.status)) {
    throw new QuotationDomainError(
      "INVALID_TRANSITION",
      `Cannot move a quotation inquiry from ${existing.status} to ${input.target}.`,
    );
  }

  const fromStatus = existing.status;
  const reviewedAt = new Date();

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.quotationInquiry.updateMany({
      where: {
        id: inquiryId,
        status: fromStatus,
      },
      data: {
        status: input.target,
        adminNote,
        adminResponse: adminResponse ?? existing.adminResponse,
        reviewedAt,
        reviewedByUserId: actor,
        statusNotifyEmailStatus: "PENDING",
        statusNotifyEmailErrorCode: null,
      },
    });

    if (result.count !== 1) {
      throw new QuotationDomainError(
        "CONFLICT",
        "This quotation inquiry was updated by another staff member. Refresh and try again.",
      );
    }

    const row = await tx.quotationInquiry.findUniqueOrThrow({
      where: { id: inquiryId },
    });

    await recordQuotationAudit(tx, {
      type: auditTypeFor(input.target),
      actorUserId: actor,
      metadata: {
        quotationInquiryId: row.id,
        fromStatus,
        toStatus: input.target,
        hasAdminResponse: Boolean(row.adminResponse),
        hasAdminNote: Boolean(adminNote),
      },
    });

    return row;
  });

  if (input.skipEmail) {
    return {
      inquiry: toQuotationInquiryAdminDto(updated),
      emailDeliveryWarning: null,
    };
  }

  const emailResult = await sendCustomerQuotationStatusNotification({
    inquiryId: updated.id,
    customerName: updated.customerName,
    email: updated.email,
    phone: updated.phone,
    productName: updated.productName,
    productSlug: updated.productSlug,
    fabricCode: updated.fabricCode,
    fabricName: updated.fabricName,
    selectedSize: updated.selectedSize,
    message: updated.message,
    status: input.target,
    adminResponse: updated.adminResponse,
  });

  const refreshed = await prisma.quotationInquiry.update({
    where: { id: updated.id },
    data: {
      statusNotifyEmailStatus: emailResult.status,
      statusNotifyEmailErrorCode:
        emailResult.status === "SENT" ? null : emailResult.errorCode,
    },
  });

  return {
    inquiry: toQuotationInquiryAdminDto(refreshed),
    emailDeliveryWarning: emailWarningFor(emailResult),
  };
}

export async function adminListQuotationInquiries(
  prisma: PrismaClient,
  claims: SessionClaims,
  options?: {
    status?: QuotationStatusFilter;
    take?: number;
    skip?: number;
  },
): Promise<QuotationInquiryAdminDto[]> {
  await authorizeQuotationAdmin(prisma, claims);

  const take = Math.min(Math.max(options?.take ?? 50, 1), 100);
  const skip = Math.max(options?.skip ?? 0, 0);
  const status =
    options?.status && options.status !== "ALL" ? options.status : undefined;

  const rows = await prisma.quotationInquiry.findMany({
    where: status ? { status } : undefined,
    orderBy: [{ createdAt: "desc" }],
    take,
    skip,
  });

  return rows.map(toQuotationInquiryAdminDto);
}

export async function adminGetQuotationInquiry(
  prisma: PrismaClient,
  claims: SessionClaims,
  inquiryId: string,
): Promise<QuotationInquiryAdminDto> {
  await authorizeQuotationAdmin(prisma, claims);

  const row = await prisma.quotationInquiry.findUnique({
    where: { id: inquiryId },
  });
  if (!row) {
    throw new QuotationDomainError("NOT_FOUND", "Quotation inquiry not found.");
  }
  return toQuotationInquiryAdminDto(row);
}

export async function adminRespondQuotationInquiry(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    inquiryId: string;
    adminResponse: string;
    adminNote?: string | null;
    skipEmail?: boolean;
  },
): Promise<AdminQuotationMutationResult> {
  return transitionQuotationStatus(prisma, claims, {
    inquiryId: input.inquiryId,
    target: "RESPONDED",
    adminResponse: input.adminResponse,
    adminNote: input.adminNote,
    skipEmail: input.skipEmail,
  });
}

export async function adminAcceptQuotationInquiry(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    inquiryId: string;
    adminNote?: string | null;
    adminResponse?: string | null;
    skipEmail?: boolean;
  },
): Promise<AdminQuotationMutationResult> {
  return transitionQuotationStatus(prisma, claims, {
    inquiryId: input.inquiryId,
    target: "ACCEPTED",
    adminNote: input.adminNote,
    adminResponse: input.adminResponse,
    skipEmail: input.skipEmail,
  });
}

export async function adminRejectQuotationInquiry(
  prisma: PrismaClient,
  claims: SessionClaims,
  input: {
    inquiryId: string;
    adminNote?: string | null;
    adminResponse?: string | null;
    skipEmail?: boolean;
  },
): Promise<AdminQuotationMutationResult> {
  return transitionQuotationStatus(prisma, claims, {
    inquiryId: input.inquiryId,
    target: "REJECTED",
    adminNote: input.adminNote,
    adminResponse: input.adminResponse,
    skipEmail: input.skipEmail,
  });
}

/** Test helper: creates a PENDING row without emails. */
export async function createPendingQuotationFixture(
  prisma: PrismaClient,
  product: {
    id: string;
    slug: string;
    name: string;
    fabricCode?: string | null;
    fabricName?: string | null;
    sizes?: string[];
  },
  overrides?: Partial<
    Pick<
      QuotationInquiry,
      | "customerName"
      | "email"
      | "phone"
      | "message"
      | "idempotencyKey"
      | "selectedSize"
    >
  >,
): Promise<QuotationInquiry> {
  const sizes = product.sizes ?? [];
  const selectedSize =
    overrides?.selectedSize ?? (sizes.length > 0 ? sizes[0]! : null);

  return prisma.quotationInquiry.create({
    data: {
      idempotencyKey:
        overrides?.idempotencyKey ??
        `admin-fix-${crypto.randomUUID().replace(/-/g, "")}`,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      fabricCode: product.fabricCode ?? null,
      fabricName: product.fabricName ?? null,
      selectedSize,
      customerName: overrides?.customerName ?? "Fixture Customer",
      email: overrides?.email ?? "fixture.quote@example.com",
      phone: overrides?.phone ?? "+92 300 0000000",
      message: overrides?.message ?? null,
      status: "PENDING",
    },
  });
}
