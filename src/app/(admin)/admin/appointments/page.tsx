import Link from "next/link";
import type { AppointmentRequestStatus } from "@/generated/prisma/client";
import {
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
  adminInputClass,
} from "@/components/admin/ui";
import { adminListAppointmentRequests } from "@/modules/storefront/appointments/admin-service";
import { requireAdminAppointmentsPageAccess } from "@/modules/storefront/appointments/page-access";
import { isAppointmentSchemaUnavailable } from "@/modules/storefront/appointments/schema-availability";
import { APPOINTMENT_REQUEST_STATUSES } from "@/modules/storefront/appointments/constants";

const PAGE_SIZE = 25;
const STATUS_FILTERS = ["ALL", ...APPOINTMENT_REQUEST_STATUSES] as const;

type SearchParams = Promise<{
  status?: string;
  page?: string;
}>;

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

      <AdminPanel className="mb-6">
        <form className="flex flex-wrap items-end gap-3" method="get">
          <label className="flex min-w-48 flex-col gap-1.5 text-sm">
            Status
            <select
              name="status"
              defaultValue={statusParam}
              className={adminInputClass}
            >
              {STATUS_FILTERS.map((value) => (
                <option key={value} value={value}>
                  {value === "ALL"
                    ? "All"
                    : value.charAt(0) + value.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="bg-primary text-primary-foreground rounded-sm px-3.5 py-2 text-sm"
          >
            Filter
          </button>
        </form>
      </AdminPanel>

      <AdminPanel>
        {!schemaReady ? (
          <p className="text-muted-foreground text-sm">
            Waiting for database activation.
          </p>
        ) : appointments.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No appointment requests match this filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-border text-muted-foreground border-b text-xs tracking-wide uppercase">
                  <th className="py-2 pr-3 font-medium">Customer</th>
                  <th className="py-2 pr-3 font-medium">Contact</th>
                  <th className="py-2 pr-3 font-medium">Preferred</th>
                  <th className="py-2 pr-3 font-medium">Purpose</th>
                  <th className="py-2 pr-3 font-medium">Submitted</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((row) => (
                  <tr
                    key={row.id}
                    className="border-border border-b last:border-0"
                  >
                    <td className="py-3 pr-3">
                      <Link
                        href={`/admin/appointments/${row.id}`}
                        className="text-foreground font-medium underline-offset-2 hover:underline"
                      >
                        {row.customerName}
                      </Link>
                    </td>
                    <td className="text-muted-foreground py-3 pr-3">
                      <div>{row.email}</div>
                      <div>{row.phone}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div>{row.preferredDate}</div>
                      <div className="text-muted-foreground">
                        {row.preferredTimeRange}
                      </div>
                    </td>
                    <td className="py-3 pr-3">{row.purposeLabel}</td>
                    <td className="text-muted-foreground py-3 pr-3">
                      {new Date(row.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {schemaReady && (page > 1 || hasNext) ? (
          <div className="mt-4 flex gap-3 text-sm">
            {page > 1 ? (
              <Link
                href={hrefFor({ page: page - 1 })}
                className="text-foreground underline-offset-2 hover:underline"
              >
                Previous
              </Link>
            ) : null}
            {hasNext ? (
              <Link
                href={hrefFor({ page: page + 1 })}
                className="text-foreground underline-offset-2 hover:underline"
              >
                Next
              </Link>
            ) : null}
          </div>
        ) : null}
      </AdminPanel>
    </div>
  );
}
