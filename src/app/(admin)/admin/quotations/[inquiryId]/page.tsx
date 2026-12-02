import { notFound } from "next/navigation";
import { QuotationStatusActions } from "@/components/admin/quotation-status-actions";
import {
  AdminDetailField,
  AdminDetailSection,
  AdminLinkButton,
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

function EmailDeliveryField({
  label,
  status,
  errorCode,
}: {
  label: string;
  status: string;
  errorCode: string | null;
}) {
  return (
    <AdminDetailField label={label}>
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={status} />
        {errorCode ? (
          <span className="text-muted-foreground text-xs">({errorCode})</span>
        ) : null}
      </div>
    </AdminDetailField>
  );
}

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
        <div className="space-y-6">
          <AdminPageHeader
            title="Quotation"
            actions={
              <AdminLinkButton href="/admin/quotations" variant="secondary">
                Back to quotations
              </AdminLinkButton>
            }
          />
          <AdminPanel>
            <p className="text-foreground text-sm font-medium">
              Database activation pending
            </p>
            <p className="text-muted-foreground mt-2 text-sm">
              Quotation tables are not available yet. Apply the Phase 7
              migration before opening inquiry details.
            </p>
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
    <div className="space-y-6">
      <AdminPageHeader
        title={inquiry.customerName}
        description={`Quotation inquiry · ${inquiry.id}`}
        actions={
          <AdminLinkButton href="/admin/quotations" variant="secondary">
            Back to list
          </AdminLinkButton>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(18rem,0.9fr)] lg:items-start">
        <div className="space-y-4">
          <AdminDetailSection title="Status">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={inquiry.status} />
              <span className="text-muted-foreground text-sm">
                {inquiry.statusLabel}
              </span>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="Submitted">
                {new Date(inquiry.createdAt).toLocaleString()}
              </AdminDetailField>
              <AdminDetailField label="Reviewed">
                {inquiry.reviewedAt
                  ? new Date(inquiry.reviewedAt).toLocaleString()
                  : "—"}
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="Customer">
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="Email">{inquiry.email}</AdminDetailField>
              <AdminDetailField label="Phone">{inquiry.phone}</AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="Product">
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="Product">
                {inquiry.productName}
              </AdminDetailField>
              <AdminDetailField label="Slug">
                {inquiry.productSlug}
              </AdminDetailField>
              <AdminDetailField label="Size">
                {inquiry.selectedSize ?? "—"}
              </AdminDetailField>
              <AdminDetailField label="Fabric">
                {fabricLine || "—"}
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="Messages">
            <dl className="grid gap-4">
              <AdminDetailField label="Customer message">
                <span className="whitespace-pre-wrap">
                  {inquiry.message?.trim() || "—"}
                </span>
              </AdminDetailField>
              <AdminDetailField label="Customer-visible response">
                <span className="whitespace-pre-wrap">
                  {inquiry.adminResponse?.trim() || "—"}
                </span>
              </AdminDetailField>
              <AdminDetailField label="Internal admin note">
                <span className="whitespace-pre-wrap">
                  {inquiry.adminNote?.trim() || "—"}
                </span>
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="Email delivery">
            <dl className="grid gap-4 sm:grid-cols-2">
              <EmailDeliveryField
                label="Customer acknowledgement"
                status={inquiry.customerAckEmailStatus}
                errorCode={inquiry.customerAckEmailErrorCode}
              />
              <EmailDeliveryField
                label="Business notify"
                status={inquiry.businessNotifyEmailStatus}
                errorCode={inquiry.businessNotifyEmailErrorCode}
              />
              <EmailDeliveryField
                label="Status notification"
                status={inquiry.statusNotifyEmailStatus}
                errorCode={inquiry.statusNotifyEmailErrorCode}
              />
            </dl>
          </AdminDetailSection>
        </div>

        <AdminDetailSection
          title="Actions"
          className="lg:sticky lg:top-16 lg:self-start"
        >
          <QuotationStatusActions inquiry={inquiry} />
        </AdminDetailSection>
      </div>
    </div>
  );
}
