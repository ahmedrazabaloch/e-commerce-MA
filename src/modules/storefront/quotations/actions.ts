"use server";

import { headers } from "next/headers";
import { getPrismaClient } from "@/lib/db";
import { createQuotationInquiry } from "@/modules/storefront/quotations/service";
import {
  mapQuotationSubmitError,
  quotationSubmitOk,
  type QuotationSubmitResult,
} from "@/modules/storefront/quotations/result";

function readFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function resolveClientIp(headerList: Headers): string | null {
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) {
      return first.slice(0, 64);
    }
  }
  const realIp = headerList.get("x-real-ip")?.trim();
  return realIp ? realIp.slice(0, 64) : null;
}

/**
 * Public storefront Server Action — persists PENDING quotation inquiries only.
 */
export async function submitQuotationInquiryAction(
  formData: FormData,
): Promise<QuotationSubmitResult> {
  try {
    const headerList = await headers();
    const prisma = getPrismaClient();

    const result = await createQuotationInquiry(prisma, {
      idempotencyKey: readFormString(formData, "idempotencyKey"),
      productSlug: readFormString(formData, "productSlug"),
      selectedSize: readFormString(formData, "selectedSize") || null,
      customerName: readFormString(formData, "customerName"),
      email: readFormString(formData, "email"),
      phone: readFormString(formData, "phone"),
      message: readFormString(formData, "message") || null,
      clientIp: resolveClientIp(headerList),
    });

    return quotationSubmitOk(result.id);
  } catch (error: unknown) {
    return mapQuotationSubmitError(error);
  }
}
