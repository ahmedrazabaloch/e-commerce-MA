import Link from "next/link";
import type { AppointmentRequestStatus } from "@/generated/prisma/client";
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
import { adminListAppointmentRequests } from "@/modules/storefront/appointments/admin-service";
import { requireAdminAppointmentsPageAccess } from "@/modules/storefront/appointments/page-access";
import { isAppointmentSchemaUnavailable } from "@/modules/storefront/appointments/schema-availability";
import { APPOINTMENT_REQUEST_STATUSES } from "@/modules/storefront/appointments/constants";

const PAGE_SIZE = 25;
const STATUS_FILTERS = ["ALL", ...APPOINTMENT_REQUEST_STATUSES] as const;

const APPOINTMENT_COLUMNS = [
  { key: "customer", header: "Customer" },
  { key: "contact", header: "Contact" },
  { key: "preferred", header: "Preferred" },
  { key: "purpose", header: "Purpose" },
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

export default async function AdminAppointmentsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { prisma, claims } = await requireAdminAppointmentsPageAccess(
    "/admin/appointments",
  );
  const params = await searchParams;
  const statusParam = (params.status ?? "ALL").toUpperCase();
  const page = Math.max(Number.parseInt(params.page ?? "1", 10) || 1, 1);
  const skip = (page - 1) * PAGE_SIZE;

  const status =
    statusParam !== "ALL" &&
    (STATUS_FILTERS as readonly string[]).includes(statusParam)
      ? (statusParam as AppointmentRequestStatus)
      : undefined;

  let schemaReady = true;
  let schemaMessage: string | null = null;
  let rows: Awaited<ReturnType<typeof adminListAppointmentRequests>> = [];

  try {
    rows = await adminListAppointmentRequests(prisma, claims, {
      status: status ?? "ALL",
      take: PAGE_SIZE + 1,
      skip,
    });
  } catch (error: unknown) {
    if (isAppointmentSchemaUnavailable(error)) {
      schemaReady = false;
      schemaMessage =
        "Appointment tables are not available yet. Apply the Phase 6A/6B additive migrations before reviewing requests.";
    } else {
      throw error;
    }
  }

  const hasNext = rows.length > PAGE_SIZE;
  const appointments = rows.slice(0, PAGE_SIZE);

  function hrefFor(overrides: { status?: string; page?: number }): string {
    const next = new URLSearchParams();
    const nextStatus = overrides.status ?? statusParam;
    const nextPage = overrides.page ?? page;
    if (nextStatus && nextStatus !== "ALL") next.set("status", nextStatus);
    if (nextPage > 1) next.set("page", String(nextPage));
    const query = next.toString();
    return query ? `/admin/appointments?${query}` : "/admin/appointments";
  }

  return (
    <div>
      <AdminPageHeader
        title="Appointments"
        description="Review atelier appointment requests. Confirm, reject, or cancel with staff authorization. Requires admin.appointments.manage."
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
            htmlFor="appointment-status"
          >
            Status
          </label>
          <select
            id="appointment-status"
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
            columns={APPOINTMENT_COLUMNS}
            isEmpty={appointments.length === 0}
            emptyMessage={
              statusParam !== "ALL"
                ? "No appointment requests match this filter."
                : "No appointment requests yet."
            }
            minWidthClassName="min-w-[48rem]"
          >
            {appointments.map((row) => {
              const emailWarningStatus = emailDeliveryWarningStatus(row);
              return (
                <AdminDataTableRow key={row.id}>
                  <AdminDataTableCell>
                    <Link
                      href={`/admin/appointments/${row.id}`}
                      className="text-foreground font-medium underline-offset-2 hover:underline"
                    >
                      {row.customerName}
                    </Link>
                  </AdminDataTableCell>
                  <AdminDataTableCell className="text-muted-foreground">
                    <div>{row.email}</div>
                    <div>{row.phone}</div>
                  </AdminDataTableCell>
                  <AdminDataTableCell>
                    <div className="text-foreground">{row.preferredDate}</div>
                    <div className="text-muted-foreground">
                      {row.preferredTimeRange}
                    </div>
                  </AdminDataTableCell>
                  <AdminDataTableCell className="text-foreground">
                    {row.purposeLabel}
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
                        href={`/admin/appointments/${row.id}`}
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
