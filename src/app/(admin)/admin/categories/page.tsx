import { CategoryActivationControls } from "@/components/admin/category-activation-controls";
import {
  AdminDataTable,
  AdminDataTableCell,
  AdminDataTableRow,
} from "@/components/admin/admin-data-table";
import {
  AdminLinkButton,
  AdminPageHeader,
  StatusBadge,
} from "@/components/admin/ui";
import { adminListCategories } from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

const CATEGORY_COLUMNS = [
  { key: "category", header: "Category" },
  { key: "sort", header: "Sort" },
  { key: "active", header: "Active" },
  { key: "actions", header: "Actions", className: "text-right" },
] as const;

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
          <AdminLinkButton href="/admin/categories/new">
            New category
          </AdminLinkButton>
        }
      />

      <AdminDataTable
        columns={CATEGORY_COLUMNS}
        isEmpty={categories.length === 0}
        emptyMessage="No categories yet. Create a category to organize the catalog."
        minWidthClassName="min-w-[36rem]"
      >
        {categories.map((category) => (
          <AdminDataTableRow key={category.id}>
            <AdminDataTableCell>
              <p className="text-foreground font-medium">{category.name}</p>
              <p className="text-muted-foreground text-xs">{category.slug}</p>
            </AdminDataTableCell>
            <AdminDataTableCell className="text-foreground">
              {category.sortOrder}
            </AdminDataTableCell>
            <AdminDataTableCell>
              <StatusBadge status={category.isActive ? "ACTIVE" : "INACTIVE"} />
            </AdminDataTableCell>
            <AdminDataTableCell>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <AdminLinkButton
                  href={`/admin/categories/${category.id}/edit`}
                  variant="secondary"
                  className="px-2.5 py-1.5 text-xs"
                >
                  Edit
                </AdminLinkButton>
                <CategoryActivationControls category={category} />
              </div>
            </AdminDataTableCell>
          </AdminDataTableRow>
        ))}
      </AdminDataTable>
    </div>
  );
}
