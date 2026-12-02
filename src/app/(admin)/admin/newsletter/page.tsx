import Link from "next/link";
import type { NewsletterSubscriptionStatus } from "@/generated/prisma/client";
import {
  AdminDataTable,
  AdminDataTableCell,
  AdminDataTableRow,
} from "@/components/admin/admin-data-table";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { AdminFilterBar } from "@/components/admin/admin-filter-bar";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { NewsletterCsvExportButton } from "@/components/admin/newsletter-csv-export-button";
import { NewsletterSubscriberActions } from "@/components/admin/newsletter-subscriber-actions";
import {
  AdminButton,
  AdminLinkButton,
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
  adminInputClass,
  humanizeAdminStatusLabel,
} from "@/components/admin/ui";
import { adminListNewsletterSubscribers } from "@/modules/storefront/newsletter/admin-service";
import { NEWSLETTER_SUBSCRIPTION_STATUSES } from "@/modules/storefront/newsletter/constants";
import { requireAdminNewsletterPageAccess } from "@/modules/storefront/newsletter/page-access";
import { isNewsletterSchemaUnavailable } from "@/modules/storefront/newsletter/schema-availability";

const PAGE_SIZE = 25;
const STATUS_FILTERS = ["ALL", ...NEWSLETTER_SUBSCRIPTION_STATUSES] as const;

const NEWSLETTER_COLUMNS = [
  { key: "email", header: "Email" },
  { key: "subscribed", header: "Subscribed" },
  { key: "status", header: "Status" },
  { key: "welcome", header: "Welcome email" },
  { key: "actions", header: "Actions", className: "text-right" },
] as const;

type SearchParams = Promise<{
  status?: string;
  page?: string;
}>;

export default async function AdminNewsletterPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { prisma, claims } =
    await requireAdminNewsletterPageAccess("/admin/newsletter");
  const params = await searchParams;
  const statusParam = (params.status ?? "ALL").toUpperCase();
  const page = Math.max(Number.parseInt(params.page ?? "1", 10) || 1, 1);
  const skip = (page - 1) * PAGE_SIZE;

  const status =
    statusParam !== "ALL" &&
    (STATUS_FILTERS as readonly string[]).includes(statusParam)
      ? (statusParam as NewsletterSubscriptionStatus)
      : undefined;

  let schemaReady = true;
  let schemaMessage: string | null = null;
  let rows: Awaited<ReturnType<typeof adminListNewsletterSubscribers>> = [];

  try {
    rows = await adminListNewsletterSubscribers(prisma, claims, {
      status: status ?? "ALL",
      take: PAGE_SIZE + 1,
      skip,
    });
  } catch (error: unknown) {
    if (isNewsletterSchemaUnavailable(error)) {
      schemaReady = false;
      schemaMessage =
        "Newsletter tables are not available yet. Apply the Phase C additive migration before managing subscribers.";
    } else {
      throw error;
    }
  }

  const hasNext = rows.length > PAGE_SIZE;
  const subscribers = rows.slice(0, PAGE_SIZE);

  function hrefFor(overrides: { status?: string; page?: number }): string {
    const next = new URLSearchParams();
    const nextStatus = overrides.status ?? statusParam;
    const nextPage = overrides.page ?? page;
    if (nextStatus && nextStatus !== "ALL") next.set("status", nextStatus);
    if (nextPage > 1) next.set("page", String(nextPage));
    const query = next.toString();
    return query ? `/admin/newsletter?${query}` : "/admin/newsletter";
  }

  const exportQuery =
    statusParam !== "ALL" ? `?status=${encodeURIComponent(statusParam)}` : "";

  return (
    <div>
      <AdminPageHeader
        title="Newsletter"
        description="Manage newsletter subscribers. Unsubscribe or reactivate with staff authorization. Requires admin.newsletter.manage."
        actions={
          schemaReady ? (
            <NewsletterCsvExportButton exportQuery={exportQuery} />
          ) : null
        }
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
            htmlFor="newsletter-status"
          >
            Status
          </label>
          <select
            id="newsletter-status"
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
            columns={NEWSLETTER_COLUMNS}
            isEmpty={subscribers.length === 0}
            emptyMessage={
              statusParam !== "ALL"
                ? "No subscribers match this filter."
                : "No newsletter subscribers yet."
            }
            minWidthClassName="min-w-[40rem]"
          >
            {subscribers.map((subscriber) => (
              <AdminDataTableRow key={subscriber.id}>
                <AdminDataTableCell>
                  <Link
                    href={`/admin/newsletter/${subscriber.id}`}
                    className="text-foreground font-medium underline-offset-2 hover:underline"
                  >
                    {subscriber.email}
                  </Link>
                </AdminDataTableCell>
                <AdminDataTableCell className="text-muted-foreground">
                  {new Date(subscriber.subscribedAt).toLocaleString()}
                </AdminDataTableCell>
                <AdminDataTableCell>
                  <StatusBadge status={subscriber.status} />
                </AdminDataTableCell>
                <AdminDataTableCell>
                  <StatusBadge status={subscriber.confirmationEmailStatus} />
                </AdminDataTableCell>
                <AdminDataTableCell>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <AdminLinkButton
                      href={`/admin/newsletter/${subscriber.id}`}
                      variant="secondary"
                      className="px-2.5 py-1.5 text-xs"
                    >
                      View
                    </AdminLinkButton>
                    <NewsletterSubscriberActions subscriber={subscriber} />
                  </div>
                </AdminDataTableCell>
              </AdminDataTableRow>
            ))}
          </AdminDataTable>

          <AdminPagination
            page={page}
            hasPrevious={page > 1}
            hasNext={hasNext}
            previousHref={page > 1 ? hrefFor({ page: page - 1 }) : undefined}
            nextHref={hasNext ? hrefFor({ page: page + 1 }) : undefined}
            showPageLabel
          />
        </>
      )}
    </div>
  );
}
