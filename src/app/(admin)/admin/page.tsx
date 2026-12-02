import Link from "next/link";
import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
import { getCatalogOverviewMetrics } from "@/modules/catalog/admin/metrics";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

export default async function AdminOverviewPage() {
  const { prisma } = await requireAdminCatalogPageAccess("/admin");
  const metrics = await getCatalogOverviewMetrics(prisma);

  const cards = [
    { label: "Total products", value: metrics.totalProducts },
    { label: "Published", value: metrics.publishedProducts },
    { label: "Draft", value: metrics.draftProducts },
    { label: "Unpublished", value: metrics.unpublishedProducts },
    { label: "Archived", value: metrics.archivedProducts },
    { label: "Categories", value: metrics.categoryCount },
    { label: "Fabric codes", value: metrics.fabricCodeCount },
  ];

  return (
    <div>
      <AdminPageHeader
        title="Overview"
        description="Live catalog counts from the database. No sales or traffic analytics in this milestone."
        actions={
          <Link
            href="/admin/products/new"
            className="bg-primary text-primary-foreground inline-flex rounded-sm px-3.5 py-2 text-sm hover:opacity-90"
          >
            New product
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <AdminPanel key={card.label} className="py-5">
            <p className="text-xs tracking-[0.16em] text-stone-500 uppercase">
              {card.label}
            </p>
            <p className="font-display mt-3 text-4xl text-stone-900">
              {card.value}
            </p>
          </AdminPanel>
        ))}
      </div>
    </div>
  );
}
