import Link from "next/link";
import type { QuotationInquiryStatus } from "@/generated/prisma/client";
import {
  AdminDataTable,
  AdminDataTableCell,
  AdminDataTableRow,
} from "@/components/admin/admin-data-table";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { AdminFilterBar } from "@/components/admin/admin-filter-bar";
import { AdminPagination } from "@/components/admin/admin-pagination";
import {
  AdminButton,
  AdminLinkButton,
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
  adminInputClass,
  humanizeAdminStatusLabel,
} from "@/components/admin/ui";
import { adminListQuotationInquiries } from "@/modules/storefront/quotations/admin-service";
import { requireAdminQuotationsPageAccess } from "@/modules/storefront/quotations/page-access";
import { isQuotationSchemaUnavailable } from "@/modules/storefront/quotations/schema-availability";
import { QUOTATION_INQUIRY_STATUSES } from "@/modules/storefront/quotations/constants";

const PAGE_SIZE = 25;
const STATUS_FILTERS = ["ALL", ...QUOTATION_INQUIRY_STATUSES] as const;

const QUOTATION_COLUMNS = [
  { key: "customer", header: "Customer" },
  { key: "product", header: "Product" },
  { key: "size", header: "Size" },
  { key: "submitted", header: "Submitted" },
  { key: "status", header: "Status" },
  { key: "actions", header: "Actions", className: "text-right" },
] as const;

type SearchParams = Promise<{
  status?: string;
  page?: string;
}>;

/** Prefer status-notify, then customer ack, then business notify when any delivery failed/skipped. */
function emailDeliveryWarningStatus(statuses: {
  customerAckEmailStatus: string;
  businessNotifyEmailStatus: string;
  statusNotifyEmailStatus: string;
}): string | null {
  for (const status of [
    statuses.statusNotifyEmailStatus,
    statuses.customerAckEmailStatus,
    statuses.businessNotifyEmailStatus,
  ]) {
    if (status === "FAILED" || status === "SKIPPED") {
      return status;
    }
  }
  return null;
}

export default async function AdminQuotationsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { prisma, claims } =
    await requireAdminQuotationsPageAccess("/admin/quotations");
  const params = await searchParams;
  const statusParam = (params.status ?? "ALL").toUpperCase();
  const page = Math.max(Number.parseInt(params.page ?? "1", 10) || 1, 1);
  const skip = (page - 1) * PAGE_SIZE;

  const status =
    statusParam !== "ALL" &&
    (STATUS_FILTERS as readonly string[]).includes(statusParam)
      ? (statusParam as QuotationInquiryStatus)
      : undefined;

  let schemaReady = true;
  let schemaMessage: string | null = null;
  let rows: Awaited<ReturnType<typeof adminListQuotationInquiries>> = [];

  try {
    rows = await adminListQuotationInquiries(prisma, claims, {
      status: status ?? "ALL",
      take: PAGE_SIZE + 1,
      skip,
    });
  } catch (error: unknown) {
    if (isQuotationSchemaUnavailable(error)) {
      schemaReady = false;
      schemaMessage =
        "Quotation tables are not available yet. Apply the Phase 7 additive migration before reviewing inquiries.";
    } else {
      throw error;
    }
  }

  const hasNext = rows.length > PAGE_SIZE;
  const inquiries = rows.slice(0, PAGE_SIZE);

  function hrefFor(overrides: { status?: string; page?: number }): string {
    const next = new URLSearchParams();
    const nextStatus = overrides.status ?? statusParam;
    const nextPage = overrides.page ?? page;
    if (nextStatus && nextStatus !== "ALL") next.set("status", nextStatus);
    if (nextPage > 1) next.set("page", String(nextPage));
    const query = next.toString();
    return query ? `/admin/quotations?${query}` : "/admin/quotations";
  }

  return (
    <div>
      <AdminPageHeader
        title="Quotations"
        description="Review product quotation inquiries. Respond, accept, or reject with staff authorization. Requires admin.quotations.manage."
      />

      {!schemaReady ? (
        <AdminPanel className="mb-6">
          <p className="text-foreground text-sm font-medium">
            Database activation pending
          </p>
          <p className="text-muted-foreground mt-2 text-sm">{schemaMessage}</p>
        </AdminPanel>
      ) : null}

      <AdminFilterBar>
        <div className="min-w-48">
          <label
            className="text-foreground mb-1.5 block text-sm font-medium"
            htmlFor="quotation-status"
          >
            Status
          </label>
          <select
            id="quotation-status"
            name="status"
            defaultValue={statusParam}
            className={adminInputClass}
          >
            {STATUS_FILTERS.map((value) => (
              <option key={value} value={value}>
                {value === "ALL" ? "All" : humanizeAdminStatusLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <AdminButton type="submit">Filter</AdminButton>
      </AdminFilterBar>

      {!schemaReady ? (
        <AdminPanel>
          <AdminEmptyState message="Waiting for database activation." />
        </AdminPanel>
      ) : (
        <>
          <AdminDataTable
            columns={QUOTATION_COLUMNS}
            isEmpty={inquiries.length === 0}
            emptyMessage={
              statusParam !== "ALL"
                ? "No quotation inquiries match this filter."
                : "No quotation inquiries yet."
            }
            minWidthClassName="min-w-[48rem]"
          >
            {inquiries.map((row) => {
              const emailWarningStatus = emailDeliveryWarningStatus(row);
              return (
                <AdminDataTableRow key={row.id}>
                  <AdminDataTableCell>
                    <Link
                      href={`/admin/quotations/${row.id}`}
                      className="text-foreground font-medium underline-offset-2 hover:underline"
                    >
                      {row.customerName}
                    </Link>
                    <div className="text-muted-foreground text-xs">
                      {row.email}
                    </div>
                    <div className="text-muted-foreground text-xs">
                      {row.phone}
                    </div>
                  </AdminDataTableCell>
                  <AdminDataTableCell>
                    <div className="text-foreground">{row.productName}</div>
                    <div className="text-muted-foreground text-xs">
                      {row.productSlug}
                    </div>
                  </AdminDataTableCell>
                  <AdminDataTableCell className="text-foreground">
                    {row.selectedSize ?? "—"}
                  </AdminDataTableCell>
                  <AdminDataTableCell className="text-muted-foreground">
                    {new Date(row.createdAt).toLocaleString()}
                  </AdminDataTableCell>
                  <AdminDataTableCell>
                    <div className="flex flex-col items-start gap-1.5">
                      <StatusBadge status={row.status} />
                      {emailWarningStatus ? (
                        <StatusBadge
                          status={emailWarningStatus}
                          label={`Email ${humanizeAdminStatusLabel(emailWarningStatus).toLowerCase()}`}
                        />
                      ) : null}
                    </div>
                  </AdminDataTableCell>
                  <AdminDataTableCell>
                    <div className="flex justify-end">
                      <AdminLinkButton
                        href={`/admin/quotations/${row.id}`}
                        variant="secondary"
                        className="px-2.5 py-1.5 text-xs"
                      >
                        Review
                      </AdminLinkButton>
                    </div>
                  </AdminDataTableCell>
                </AdminDataTableRow>
              );
            })}
          </AdminDataTable>

          <AdminPagination
            page={page}
            hasPrevious={page > 1}
            hasNext={hasNext}
            previousHref={page > 1 ? hrefFor({ page: page - 1 }) : undefined}
            nextHref={hasNext ? hrefFor({ page: page + 1 }) : undefined}
            showPageLabel={page > 1 || hasNext}
          />
        </>
      )}
    </div>
  );
}
