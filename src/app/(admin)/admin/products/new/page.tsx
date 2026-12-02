import { ProductForm } from "@/components/admin/product-form";
import {
  AdminLinkButton,
  AdminPageHeader,
  AdminPanel,
} from "@/components/admin/ui";
import {
  adminListCategories,
  adminListFabricCodes,
  adminListProducts,
} from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";

export default async function AdminNewProductPage() {
  const { prisma, claims } = await requireAdminCatalogPageAccess(
    "/admin/products/new",
  );

  const [categories, fabrics, relatedOptions] = await Promise.all([
    adminListCategories(prisma, claims, { includeInactive: false }),
    adminListFabricCodes(prisma, claims, { includeInactive: false }),
    adminListProducts(prisma, claims, {
      includeArchived: false,
      take: 100,
    }),
  ]);

  return (
    <div className="space-y-6 pb-6">
      <AdminPageHeader
        title="New product"
        description="Creates as DRAFT. Publish with the lifecycle controls on the product detail page after review."
        actions={
          <AdminLinkButton href="/admin/products" variant="secondary">
            Back to products
          </AdminLinkButton>
        }
      />
      <AdminPanel>
        <ProductForm
          mode="create"
          categories={categories}
          fabrics={fabrics}
          relatedOptions={relatedOptions}
        />
      </AdminPanel>
    </div>
  );
}
