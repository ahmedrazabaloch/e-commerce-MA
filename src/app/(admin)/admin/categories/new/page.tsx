import Link from "next/link";
import { CategoryForm } from "@/components/admin/category-form";
import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

export default async function AdminNewCategoryPage() {
  await requireAdminCatalogPageAccess("/admin/categories/new");

  return (
    <div>
      <AdminPageHeader
        title="New category"
        description="Slug must be lowercase kebab-case."
        actions={
          <Link
            href="/admin/categories"
            className="text-sm text-stone-600 hover:underline"
          >
            Back to categories
          </Link>
        }
      />
      <AdminPanel>
        <CategoryForm mode="create" />
      </AdminPanel>
    </div>
  );
}
