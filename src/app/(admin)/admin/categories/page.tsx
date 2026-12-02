import Link from "next/link";
import { CategoryActivationControls } from "@/components/admin/category-activation-controls";
import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
import { adminListCategories } from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

export default async function AdminCategoriesPage() {
  const { prisma, claims } =
    await requireAdminCatalogPageAccess("/admin/categories");
  const categories = await adminListCategories(prisma, claims, {
    includeInactive: true,
  });

  return (
    <div>
      <AdminPageHeader
        title="Categories"
        description="Taxonomy used by products and the storefront collections."
        actions={
          <Link
            href="/admin/categories/new"
            className="bg-primary text-primary-foreground inline-flex rounded-sm px-3.5 py-2 text-sm hover:opacity-90"
          >
            New category
          </Link>
        }
      />

      <AdminPanel className="overflow-x-auto p-0 sm:p-0">
        <table className="min-w-full text-left text-sm">
          <thead className="border-border bg-secondary text-muted-foreground border-b text-xs tracking-[0.12em] uppercase">
            <tr>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Sort</th>
              <th className="px-4 py-3 font-medium">Active</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {categories.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-4 py-10 text-center text-stone-500"
                >
                  No categories yet.
                </td>
              </tr>
            ) : (
              categories.map((category) => (
                <tr
                  key={category.id}
                  className="border-b border-stone-200/80 last:border-0"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/categories/${category.id}/edit`}
                      className="font-medium text-stone-900 hover:underline"
                    >
                      {category.name}
                    </Link>
                    <p className="text-xs text-stone-500">{category.slug}</p>
                  </td>
                  <td className="px-4 py-3 text-stone-700">
                    {category.sortOrder}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        category.isActive
                          ? "text-emerald-800"
                          : "text-stone-500"
                      }
                    >
                      {category.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        href={`/admin/categories/${category.id}/edit`}
                        className="text-sm text-stone-700 hover:underline"
                      >
                        Edit
                      </Link>
                      <CategoryActivationControls category={category} />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </AdminPanel>
    </div>
  );
}
