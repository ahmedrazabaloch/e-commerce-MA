import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryForm } from "@/components/admin/category-form";
import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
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

  return (
    <div>
      <AdminPageHeader
        title="Edit category"
        description={category.name}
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
        <CategoryForm mode="edit" category={category} />
      </AdminPanel>
    </div>
  );
}
