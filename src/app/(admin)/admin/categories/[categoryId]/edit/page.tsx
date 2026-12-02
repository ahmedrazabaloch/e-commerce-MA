import { notFound } from "next/navigation";
import { CategoryActivationControls } from "@/components/admin/category-activation-controls";
import { CategoryForm } from "@/components/admin/category-form";
import {
  AdminDetailField,
  AdminDetailSection,
  AdminLinkButton,
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
} from "@/components/admin/ui";
import { adminGetCategory } from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";
import { CatalogDomainError } from "@/modules/catalog/errors";

type Params = Promise<{ categoryId: string }>;

export default async function AdminEditCategoryPage({
  params,
}: {
  params: Params;
}) {
  const { categoryId } = await params;
  const { prisma, claims } = await requireAdminCatalogPageAccess(
    `/admin/categories/${categoryId}/edit`,
  );

  let category;
  try {
    category = await adminGetCategory(prisma, claims, categoryId);
  } catch (error: unknown) {
    if (error instanceof CatalogDomainError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const statusKey = category.isActive ? "ACTIVE" : "INACTIVE";

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Edit category"
        description={`${category.name} · catalog fields below. Activation stays separate from the form.`}
        actions={
          <AdminLinkButton href="/admin/categories" variant="secondary">
            Back to categories
          </AdminLinkButton>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(16rem,0.85fr)] lg:items-start">
        <div className="space-y-4">
          <AdminDetailSection title="Overview">
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="Name">{category.name}</AdminDetailField>
              <AdminDetailField label="Slug">{category.slug}</AdminDetailField>
              <AdminDetailField label="Created">
                {new Date(category.createdAt).toLocaleString()}
              </AdminDetailField>
              <AdminDetailField label="Updated">
                {new Date(category.updatedAt).toLocaleString()}
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminPanel>
            <p className="text-muted-foreground mb-4 text-sm">
              Editable catalog fields. Save does not change active/inactive
              status.
            </p>
            <CategoryForm mode="edit" category={category} />
          </AdminPanel>
        </div>

        <AdminDetailSection
          title="Status"
          className="lg:sticky lg:top-16 lg:self-start"
        >
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={statusKey} />
          </div>
          <p className="text-muted-foreground text-sm">
            Use activate/deactivate here or on the categories list. These
            actions are separate from saving catalog fields.
          </p>
          <CategoryActivationControls category={category} />
        </AdminDetailSection>
      </div>
    </div>
  );
}
