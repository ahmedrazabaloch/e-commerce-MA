import Link from "next/link";
import type { ProductStatus } from "@/generated/prisma/client";
import {
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
  adminInputClass,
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
          <Link
            href="/admin/products/new"
            className="bg-primary text-primary-foreground inline-flex rounded-sm px-3.5 py-2 text-sm hover:opacity-90"
          >
            New product
          </Link>
        }
      />

      <AdminPanel className="mb-6">
        <form className="grid gap-3 sm:grid-cols-[1fr_auto_auto]" method="get">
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
                {value === "ALL" ? "All statuses" : value}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="bg-primary text-primary-foreground rounded-sm px-3.5 py-2 text-sm hover:opacity-90"
          >
            Apply
          </button>
        </form>
      </AdminPanel>

      <AdminPanel className="overflow-x-auto p-0 sm:p-0">
        <table className="min-w-full text-left text-sm">
          <thead className="border-border bg-secondary text-muted-foreground border-b text-xs tracking-[0.12em] uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Pricing</th>
              <th className="px-4 py-3 font-medium">Updated</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center text-stone-500"
                >
                  No products match these filters.
                </td>
              </tr>
            ) : (
              products.map((product) => (
                <tr
                  key={product.id}
                  className="border-b border-stone-200/80 last:border-0"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/products/${product.id}`}
                      className="font-medium text-stone-900 hover:underline"
                    >
                      {product.name}
                    </Link>
                    <p className="text-xs text-stone-500">{product.slug}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={product.status} />
                  </td>
                  <td className="px-4 py-3 text-stone-700">
                    {product.pricingKind === "QUOTATION"
                      ? "Quotation"
                      : formatPkrFromPaisa(product.pricePaisa)}
                  </td>
                  <td className="px-4 py-3 text-stone-500">
                    {product.updatedAt.toLocaleDateString("en-PK")}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </AdminPanel>

      <div className="mt-4 flex items-center justify-between text-sm">
        {page > 1 ? (
          <Link
            href={hrefFor({ page: page - 1 })}
            className="text-stone-700 hover:underline"
          >
            Previous
          </Link>
        ) : (
          <span />
        )}
        <span className="text-stone-500">Page {page}</span>
        {hasNext ? (
          <Link
            href={hrefFor({ page: page + 1 })}
            className="text-stone-700 hover:underline"
          >
            Next
          </Link>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}
