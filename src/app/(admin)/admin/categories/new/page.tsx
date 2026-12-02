import { CategoryForm } from "@/components/admin/category-form";
import {
  AdminLinkButton,
  AdminPageHeader,
  AdminPanel,
} from "@/components/admin/ui";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

export default async function AdminNewCategoryPage() {
  await requireAdminCatalogPageAccess("/admin/categories/new");

  return (
    <div className="space-y-6 pb-6">
      <AdminPageHeader
        title="New category"
        description="Slug must be lowercase kebab-case. Activation is managed after create from the categories list or edit page."
        actions={
          <AdminLinkButton href="/admin/categories" variant="secondary">
            Back to categories
          </AdminLinkButton>
        }
      />
      <AdminPanel>
        <CategoryForm mode="create" />
      </AdminPanel>
    </div>
  );
}
