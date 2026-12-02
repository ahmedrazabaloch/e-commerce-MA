import Link from "next/link";
import {
  loadAdminOverviewPayload,
  type AdminOverviewQueueCard,
} from "@/components/admin/load-admin-overview";
import {
  AdminLinkButton,
  AdminPageHeader,
  AdminPanel,
} from "@/components/admin/ui";
import { requireAdminShellPageAccess } from "@/modules/storefront/hero/page-access";
import { loadUserPermissionKeys } from "@/modules/identity/rbac/authorize";
import { cn } from "@/lib/utils";

function QueueCard({ card }: { card: AdminOverviewQueueCard }) {
  const body = (
    <>
      <p className="text-muted-foreground text-[0.65rem] font-medium tracking-[0.14em] uppercase">
        {card.label}
      </p>
      <p className="font-display text-foreground mt-2 text-3xl tabular-nums">
        {card.unavailableMessage ? "—" : (card.value ?? "—")}
      </p>
      <p className="text-muted-foreground mt-1.5 text-xs leading-snug">
        {card.unavailableMessage ?? card.hint}
      </p>
    </>
  );

  if (card.unavailableMessage) {
    return <AdminPanel className="py-4">{body}</AdminPanel>;
  }

  return (
    <Link
      href={card.href}
      className="border-border bg-card text-card-foreground hover:border-foreground/25 block rounded-sm border p-4 transition-colors duration-200 ease-out motion-reduce:transition-none sm:p-5"
    >
      {body}
    </Link>
  );
}

export default async function AdminOverviewPage() {
  const { prisma, actorUserId } = await requireAdminShellPageAccess("/admin");
  const permissionKeys = await loadUserPermissionKeys(prisma, actorUserId);
  const overview = await loadAdminOverviewPayload(prisma, permissionKeys);

  const catalogCards = overview.catalog
    ? [
        { label: "Total products", value: overview.catalog.totalProducts },
        { label: "Published", value: overview.catalog.publishedProducts },
        { label: "Draft", value: overview.catalog.draftProducts },
        { label: "Unpublished", value: overview.catalog.unpublishedProducts },
        { label: "Archived", value: overview.catalog.archivedProducts },
        { label: "Categories", value: overview.catalog.categoryCount },
        { label: "Fabric codes", value: overview.catalog.fabricCodeCount },
      ]
    : [];

  return (
    <div className="space-y-8">
      <AdminPageHeader
        title="Overview"
        description="Work queues and catalog health for sections you can access. Counts come from the live database only."
        actions={
          overview.catalog ? (
            <AdminLinkButton href="/admin/products/new">
              New product
            </AdminLinkButton>
          ) : null
        }
      />

      {overview.queues.length > 0 ? (
        <section className="space-y-3" aria-labelledby="admin-work-queues">
          <h2
            id="admin-work-queues"
            className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase"
          >
            Work queues
          </h2>
          <div
            className={cn(
              "grid gap-3",
              overview.queues.length === 1
                ? "sm:grid-cols-1 md:max-w-sm"
                : "sm:grid-cols-2",
            )}
          >
            {overview.queues.map((card) => (
              <QueueCard key={card.id} card={card} />
            ))}
          </div>
        </section>
      ) : null}

      {overview.catalog ? (
        <section className="space-y-3" aria-labelledby="admin-catalog-health">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2
              id="admin-catalog-health"
              className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase"
            >
              Catalog health
            </h2>
            <Link
              href="/admin/products"
              className="text-foreground text-xs underline-offset-2 hover:underline"
            >
              View products
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {catalogCards.map((card) => (
              <AdminPanel key={card.label} className="px-3 py-3 sm:px-4">
                <p className="text-muted-foreground text-[0.65rem] tracking-[0.12em] uppercase">
                  {card.label}
                </p>
                <p className="font-display text-foreground mt-1.5 text-2xl tabular-nums">
                  {card.value}
                </p>
              </AdminPanel>
            ))}
          </div>
        </section>
      ) : null}

      {overview.secondary.length > 0 ? (
        <section className="space-y-3" aria-labelledby="admin-other-metrics">
          <h2
            id="admin-other-metrics"
            className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase"
          >
            Other metrics
          </h2>
          <div
            className={cn(
              "grid gap-3",
              overview.secondary.length === 1
                ? "sm:grid-cols-1 md:max-w-sm"
                : "sm:grid-cols-2",
            )}
          >
            {overview.secondary.map((card) => (
              <QueueCard key={card.id} card={card} />
            ))}
          </div>
        </section>
      ) : null}

      {!overview.catalog &&
      overview.queues.length === 0 &&
      overview.secondary.length === 0 ? (
        <AdminPanel>
          <p className="text-foreground text-sm font-medium">
            No section metrics available
          </p>
          <p className="text-muted-foreground mt-2 text-sm">
            Your account can open the admin shell, but it does not currently
            include catalog, homepage, appointments, quotations, or newsletter
            permissions. Ask a Super Admin if you need access to those areas.
          </p>
        </AdminPanel>
      ) : null}
    </div>
  );
}
