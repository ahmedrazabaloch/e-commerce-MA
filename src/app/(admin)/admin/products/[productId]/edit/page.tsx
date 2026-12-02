import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import {
  AdminLinkButton,
  AdminPageHeader,
  AdminPanel,
} from "@/components/admin/ui";
import {
  adminGetProduct,
  adminListCategories,
  adminListFabricCodes,
  adminListProducts,
} from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";
import { CatalogDomainError } from "@/modules/catalog/errors";

type Params = Promise<{ productId: string }>;

export default async function AdminEditProductPage({
  params,
}: {
  params: Params;
}) {
  const { productId } = await params;
  const { prisma, claims } = await requireAdminCatalogPageAccess(
    `/admin/products/${productId}/edit`,
  );

  let product;
  try {
    product = await adminGetProduct(prisma, claims, productId);
  } catch (error: unknown) {
    if (error instanceof CatalogDomainError && error.code === "NOT_FOUND") {
      notFound();
    }
    throw error;
  }

  const [categories, fabrics, relatedOptions] = await Promise.all([
    adminListCategories(prisma, claims, { includeInactive: true }),
    adminListFabricCodes(prisma, claims, { includeInactive: true }),
    adminListProducts(prisma, claims, { includeArchived: true, take: 100 }),
  ]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Edit product"
        description={`${product.name} · catalog fields only. Status remains ${product.status} until a lifecycle action runs on the detail page.`}
        actions={
          <AdminLinkButton
            href={`/admin/products/${product.id}`}
            variant="secondary"
          >
            Back to detail
          </AdminLinkButton>
        }
      />
      <AdminPanel>
        <ProductForm
          mode="edit"
          product={product}
          categories={categories}
          fabrics={fabrics}
          relatedOptions={relatedOptions}
        />
      </AdminPanel>
    </div>
  );
}
