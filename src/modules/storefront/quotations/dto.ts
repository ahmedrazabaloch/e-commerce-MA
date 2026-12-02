import type {
  QuotationEmailDeliveryStatus,
  QuotationInquiry,
  QuotationInquiryStatus,
} from "@/generated/prisma/client";
import {
  QUOTATION_STATUS_LABELS,
  type QuotationInquiryStatusCode,
} from "@/modules/storefront/quotations/constants";

export type QuotationInquiryAdminDto = {
  id: string;
  productId: string;
  productSlug: string;
  productName: string;
  fabricCode: string | null;
  fabricName: string | null;
  selectedSize: string | null;
  customerName: string;
  email: string;
  phone: string;
  message: string | null;
  status: QuotationInquiryStatus;
  statusLabel: string;
  adminNote: string | null;
  adminResponse: string | null;
  reviewedAt: string | null;
  reviewedByUserId: string | null;
  customerAckEmailStatus: QuotationEmailDeliveryStatus;
  businessNotifyEmailStatus: QuotationEmailDeliveryStatus;
  statusNotifyEmailStatus: QuotationEmailDeliveryStatus;
  customerAckEmailErrorCode: string | null;
  businessNotifyEmailErrorCode: string | null;
  statusNotifyEmailErrorCode: string | null;
  createdAt: string;
  updatedAt: string;
};

export function toQuotationInquiryAdminDto(
  row: QuotationInquiry,
): QuotationInquiryAdminDto {
  return {
    id: row.id,
    productId: row.productId,
    productSlug: row.productSlug,
    productName: row.productName,
    fabricCode: row.fabricCode,
    fabricName: row.fabricName,
    selectedSize: row.selectedSize,
    customerName: row.customerName,
    email: row.email,
    phone: row.phone,
    message: row.message,
    status: row.status,
    statusLabel:
      QUOTATION_STATUS_LABELS[row.status as QuotationInquiryStatusCode] ??
      row.status,
    adminNote: row.adminNote,
    adminResponse: row.adminResponse,
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    reviewedByUserId: row.reviewedByUserId,
    customerAckEmailStatus: row.customerAckEmailStatus,
    businessNotifyEmailStatus: row.businessNotifyEmailStatus,
    statusNotifyEmailStatus: row.statusNotifyEmailStatus,
    customerAckEmailErrorCode: row.customerAckEmailErrorCode,
    businessNotifyEmailErrorCode: row.businessNotifyEmailErrorCode,
    statusNotifyEmailErrorCode: row.statusNotifyEmailErrorCode,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
