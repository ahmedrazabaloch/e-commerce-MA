import Link from "next/link";
import { notFound } from "next/navigation";
import { QuotationStatusActions } from "@/components/admin/quotation-status-actions";
import {
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
} from "@/components/admin/ui";
import { adminGetQuotationInquiry } from "@/modules/storefront/quotations/admin-service";
import { QuotationDomainError } from "@/modules/storefront/quotations/errors";
import { requireAdminQuotationsPageAccess } from "@/modules/storefront/quotations/page-access";
import { isQuotationSchemaUnavailable } from "@/modules/storefront/quotations/schema-availability";

type PageProps = {
  params: Promise<{ inquiryId: string }>;
};

export default async function AdminQuotationDetailPage({ params }: PageProps) {
  const { inquiryId } = await params;
  const { prisma, claims } = await requireAdminQuotationsPageAccess(
    `/admin/quotations/${inquiryId}`,
  );

  let inquiry;
  try {
    inquiry = await adminGetQuotationInquiry(prisma, claims, inquiryId);
  } catch (error: unknown) {
    if (isQuotationSchemaUnavailable(error)) {
      return (
        <div>
          <AdminPageHeader title="Quotation" />
          <AdminPanel>
            <p className="text-sm">
              Quotation tables are not available yet. Apply the Phase 7
              migration before opening inquiry details.
            </p>
            <Link
              href="/admin/quotations"
              className="text-foreground mt-4 inline-block text-sm underline-offset-2 hover:underline"
            >
              Back to quotations
            </Link>
          </AdminPanel>
        </div>
      );
    }
    if (error instanceof QuotationDomainError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const fabricLine = [inquiry.fabricName, inquiry.fabricCode]
    .filter(Boolean)
    .join(" · ");

  return (
    <div>
      <AdminPageHeader
        title={inquiry.customerName}
        description={`Inquiry ${inquiry.id}`}
        actions={
          <Link
            href="/admin/quotations"
            className="border-border text-foreground hover:bg-secondary rounded-sm border px-3.5 py-2 text-sm"
          >
            Back to list
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <AdminPanel>
          <div className="mb-4 flex items-center gap-3">
            <StatusBadge status={inquiry.status} />
            <span className="text-muted-foreground text-sm">
              {inquiry.statusLabel}
            </span>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="text-foreground mt-1">{inquiry.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Phone</dt>
              <dd className="text-foreground mt-1">{inquiry.phone}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Product</dt>
              <dd className="text-foreground mt-1">{inquiry.productName}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Slug</dt>
              <dd className="text-foreground mt-1">{inquiry.productSlug}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Size</dt>
              <dd className="text-foreground mt-1">
                {inquiry.selectedSize ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Fabric</dt>
              <dd className="text-foreground mt-1">{fabricLine || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Submitted</dt>
              <dd className="text-foreground mt-1">
                {new Date(inquiry.createdAt).toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Reviewed</dt>
              <dd className="text-foreground mt-1">
                {inquiry.reviewedAt
                  ? new Date(inquiry.reviewedAt).toLocaleString()
                  : "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">Customer message</dt>
              <dd className="text-foreground mt-1 whitespace-pre-wrap">
                {inquiry.message?.trim() || "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">
                Customer-visible response
              </dt>
              <dd className="text-foreground mt-1 whitespace-pre-wrap">
                {inquiry.adminResponse?.trim() || "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">Internal admin note</dt>
              <dd className="text-foreground mt-1 whitespace-pre-wrap">
                {inquiry.adminNote?.trim() || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Ack email</dt>
              <dd className="text-foreground mt-1">
                {inquiry.customerAckEmailStatus}
                {inquiry.customerAckEmailErrorCode
                  ? ` (${inquiry.customerAckEmailErrorCode})`
                  : ""}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Business notify</dt>
              <dd className="text-foreground mt-1">
                {inquiry.businessNotifyEmailStatus}
                {inquiry.businessNotifyEmailErrorCode
                  ? ` (${inquiry.businessNotifyEmailErrorCode})`
                  : ""}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Status email</dt>
              <dd className="text-foreground mt-1">
                {inquiry.statusNotifyEmailStatus}
                {inquiry.statusNotifyEmailErrorCode
                  ? ` (${inquiry.statusNotifyEmailErrorCode})`
                  : ""}
              </dd>
            </div>
          </dl>
        </AdminPanel>

        <AdminPanel>
          <h2 className="text-foreground mb-3 text-sm font-medium tracking-wide uppercase">
            Status actions
          </h2>
          <QuotationStatusActions inquiry={inquiry} />
        </AdminPanel>
      </div>
    </div>
  );
}
