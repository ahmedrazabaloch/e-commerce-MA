import Link from "next/link";
import { ProductForm } from "@/components/admin/product-form";
import { AdminPageHeader, AdminPanel } from "@/components/admin/ui";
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
    <div>
      <AdminPageHeader
        title="New product"
        description="Creates as DRAFT. Publish with the lifecycle controls after review."
        actions={
          <Link
            href="/admin/products"
            className="text-sm text-stone-600 hover:underline"
          >
            Back to products
          </Link>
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
