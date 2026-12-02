"use server";

import { getPrismaClient } from "@/lib/db";
import { sessionClaimsFromAuthSession } from "@/modules/catalog/admin/session-claims";
import { auth } from "@/modules/identity/auth";
import { AuthorizationError } from "@/modules/identity/rbac/authorize";
import { consumeRateLimit } from "@/modules/identity/rate-limit";
import {
  adminAcceptQuotationInquiry,
  adminGetQuotationInquiry,
  adminListQuotationInquiries,
  adminRejectQuotationInquiry,
  adminRespondQuotationInquiry,
  type QuotationStatusFilter,
} from "@/modules/storefront/quotations/admin-service";
import {
  mapQuotationAdminError,
  quotationAdminOk,
  type QuotationAdminMutationPayload,
  type QuotationAdminResult,
} from "@/modules/storefront/quotations/admin-result";
import { authorizeQuotationAdmin } from "@/modules/storefront/quotations/authorize-quotation-admin";
import {
  QUOTATION_ADMIN_MUTATION_RATE_LIMIT,
  QUOTATION_ADMIN_MUTATION_RATE_WINDOW_MS,
} from "@/modules/storefront/quotations/constants";
import type { QuotationInquiryAdminDto } from "@/modules/storefront/quotations/dto";

async function withQuotationAdminSession<T>(
  run: (
    prisma: ReturnType<typeof getPrismaClient>,
    claims: ReturnType<typeof sessionClaimsFromAuthSession>,
  ) => Promise<T>,
  options?: { mutate?: boolean },
): Promise<QuotationAdminResult<T>> {
  try {
    const prisma = getPrismaClient();
    const session = await auth();
    const claims = sessionClaimsFromAuthSession(session);
    if (!claims.sub) {
      throw new AuthorizationError("Authentication required.");
    }
    const { actorUserId } = await authorizeQuotationAdmin(prisma, claims);
    if (options?.mutate) {
      await consumeRateLimit(prisma, {
        bucketKey: `admin-quotations-mut:${actorUserId}`,
        limit: QUOTATION_ADMIN_MUTATION_RATE_LIMIT,
        windowMs: QUOTATION_ADMIN_MUTATION_RATE_WINDOW_MS,
      });
    }
    const data = await run(prisma, claims);
    return quotationAdminOk(data);
  } catch (error: unknown) {
    return mapQuotationAdminError(error);
  }
}

export async function listQuotationInquiriesAdminAction(input?: {
  status?: QuotationStatusFilter;
  take?: number;
  skip?: number;
}): Promise<QuotationAdminResult<QuotationInquiryAdminDto[]>> {
  return withQuotationAdminSession((prisma, claims) =>
    adminListQuotationInquiries(prisma, claims, input),
  );
}

export async function getQuotationInquiryAdminAction(input: {
  inquiryId: string;
}): Promise<QuotationAdminResult<QuotationInquiryAdminDto>> {
  return withQuotationAdminSession((prisma, claims) =>
    adminGetQuotationInquiry(prisma, claims, input.inquiryId),
  );
}

export async function respondQuotationInquiryAdminAction(input: {
  inquiryId: string;
  adminResponse: string;
  adminNote?: string | null;
}): Promise<QuotationAdminResult<QuotationAdminMutationPayload>> {
  return withQuotationAdminSession(
    (prisma, claims) =>
      adminRespondQuotationInquiry(prisma, claims, {
        inquiryId: input.inquiryId,
        adminResponse: input.adminResponse,
        adminNote: input.adminNote,
      }),
    { mutate: true },
  );
}

export async function acceptQuotationInquiryAdminAction(input: {
  inquiryId: string;
  adminNote?: string | null;
  adminResponse?: string | null;
}): Promise<QuotationAdminResult<QuotationAdminMutationPayload>> {
  return withQuotationAdminSession(
    (prisma, claims) =>
      adminAcceptQuotationInquiry(prisma, claims, {
        inquiryId: input.inquiryId,
        adminNote: input.adminNote,
        adminResponse: input.adminResponse,
      }),
    { mutate: true },
  );
}

export async function rejectQuotationInquiryAdminAction(input: {
  inquiryId: string;
  adminNote?: string | null;
  adminResponse?: string | null;
}): Promise<QuotationAdminResult<QuotationAdminMutationPayload>> {
  return withQuotationAdminSession(
    (prisma, claims) =>
      adminRejectQuotationInquiry(prisma, claims, {
        inquiryId: input.inquiryId,
        adminNote: input.adminNote,
        adminResponse: input.adminResponse,
      }),
    { mutate: true },
  );
}
