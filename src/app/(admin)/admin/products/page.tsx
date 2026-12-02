import Link from "next/link";
import type { ProductStatus } from "@/generated/prisma/client";
import {
  AdminDataTable,
  AdminDataTableCell,
  AdminDataTableRow,
} from "@/components/admin/admin-data-table";
import { AdminFilterBar } from "@/components/admin/admin-filter-bar";
import { AdminPagination } from "@/components/admin/admin-pagination";
import {
  AdminButton,
  AdminLinkButton,
  AdminPageHeader,
  StatusBadge,
  adminInputClass,
  humanizeAdminStatusLabel,
} from "@/components/admin/ui";
import { formatPkrFromPaisa } from "@/modules/catalog/admin/format-price";
import { adminListProducts } from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

const PAGE_SIZE = 20;
const STATUS_FILTERS = [
  "ALL",
  "DRAFT",
  "PUBLISHED",
  "UNPUBLISHED",
  "ARCHIVED",
] as const;

const PRODUCT_COLUMNS = [
  { key: "product", header: "Product" },
  { key: "status", header: "Status" },
  { key: "pricing", header: "Pricing" },
  { key: "updated", header: "Updated" },
  { key: "actions", header: "Actions", className: "text-right" },
] as const;

type SearchParams = Promise<{
  q?: string;
  status?: string;
  page?: string;
}>;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { prisma, claims } =
    await requireAdminCatalogPageAccess("/admin/products");
  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const statusParam = (params.status ?? "ALL").toUpperCase();
  const page = Math.max(Number.parseInt(params.page ?? "1", 10) || 1, 1);
  const skip = (page - 1) * PAGE_SIZE;

  const status =
    statusParam !== "ALL" &&
    (STATUS_FILTERS as readonly string[]).includes(statusParam)
      ? (statusParam as ProductStatus)
      : undefined;

  const rows = await adminListProducts(prisma, claims, {
    search: q || undefined,
    status,
    includeArchived: statusParam === "ARCHIVED" || statusParam === "ALL",
    take: PAGE_SIZE + 1,
    skip,
  });

  const hasNext = rows.length > PAGE_SIZE;
  const products = rows.slice(0, PAGE_SIZE);

  function hrefFor(overrides: {
    q?: string;
    status?: string;
    page?: number;
  }): string {
    const next = new URLSearchParams();
    const nextQ = overrides.q ?? q;
    const nextStatus = overrides.status ?? statusParam;
    const nextPage = overrides.page ?? page;
    if (nextQ) next.set("q", nextQ);
    if (nextStatus && nextStatus !== "ALL") next.set("status", nextStatus);
    if (nextPage > 1) next.set("page", String(nextPage));
    const query = next.toString();
    return query ? `/admin/products?${query}` : "/admin/products";
  }

  return (
    <div>
      <AdminPageHeader
        title="Products"
        description="Create drafts, edit catalog fields, and manage lifecycle with dedicated actions."
        actions={
          <AdminLinkButton href="/admin/products/new">
            New product
          </AdminLinkButton>
        }
      />

      <AdminFilterBar>
        <div className="min-w-[14rem] flex-1">
          <label className="sr-only" htmlFor="q">
            Search products
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search by name or slug"
            className={adminInputClass}
          />
        </div>
        <div className="min-w-[11rem]">
          <label className="sr-only" htmlFor="status">
            Status filter
          </label>
          <select
            id="status"
            name="status"
            defaultValue={statusParam}
            className={adminInputClass}
          >
            {STATUS_FILTERS.map((value) => (
              <option key={value} value={value}>
                {value === "ALL"
                  ? "All statuses"
                  : humanizeAdminStatusLabel(value)}
              </option>
            ))}
          </select>
        </div>
        <AdminButton type="submit">Apply</AdminButton>
      </AdminFilterBar>

      <AdminDataTable
        columns={PRODUCT_COLUMNS}
        isEmpty={products.length === 0}
        emptyMessage={
          q || statusParam !== "ALL"
            ? "No products match these filters."
            : "No products yet. Create a draft to get started."
        }
        minWidthClassName="min-w-[40rem]"
      >
        {products.map((product) => (
          <AdminDataTableRow key={product.id}>
            <AdminDataTableCell>
              <Link
                href={`/admin/products/${product.id}`}
                className="text-foreground font-medium underline-offset-2 hover:underline"
              >
                {product.name}
              </Link>
              <p className="text-muted-foreground text-xs">{product.slug}</p>
            </AdminDataTableCell>
            <AdminDataTableCell>
              <StatusBadge status={product.status} />
            </AdminDataTableCell>
            <AdminDataTableCell className="text-foreground">
              {product.pricingKind === "QUOTATION"
                ? "Quotation"
                : formatPkrFromPaisa(product.pricePaisa)}
            </AdminDataTableCell>
            <AdminDataTableCell className="text-muted-foreground">
              {product.updatedAt.toLocaleDateString("en-PK")}
            </AdminDataTableCell>
            <AdminDataTableCell>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <AdminLinkButton
                  href={`/admin/products/${product.id}`}
                  variant="secondary"
                  className="px-2.5 py-1.5 text-xs"
                >
                  View
                </AdminLinkButton>
                <AdminLinkButton
                  href={`/admin/products/${product.id}/edit`}
                  variant="secondary"
                  className="px-2.5 py-1.5 text-xs"
                >
                  Edit
                </AdminLinkButton>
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
      />
    </div>
  );
}
