import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductImageManager } from "@/components/admin/product-image-manager";
import { ProductLifecycleControls } from "@/components/admin/product-lifecycle-controls";
import { RelatedProductsForm } from "@/components/admin/related-products-form";
import {
  AdminDetailField,
  AdminDetailSection,
  AdminLinkButton,
  AdminPageHeader,
  StatusBadge,
  humanizeAdminStatusLabel,
} from "@/components/admin/ui";
import { formatPkrFromPaisa } from "@/modules/catalog/admin/format-price";
import { adminListProductImages } from "@/modules/catalog/admin/image-operations";
import {
  adminGetProduct,
  adminListProducts,
} from "@/modules/catalog/admin/operations";
import { requireAdminCatalogPageAccess } from "@/modules/catalog/admin/page-access";
import { CatalogDomainError } from "@/modules/catalog/errors";

type Params = Promise<{ productId: string }>;

export default async function AdminProductDetailPage({
  params,
}: {
  params: Params;
}) {
  const { productId } = await params;
  const { prisma, claims } = await requireAdminCatalogPageAccess(
    `/admin/products/${productId}`,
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

  const [relatedOptions, images] = await Promise.all([
    adminListProducts(prisma, claims, {
      includeArchived: true,
      take: 100,
    }),
    adminListProductImages(prisma, claims, product.id),
  ]);
  const related = relatedOptions.filter((item) =>
    product.relatedProductIds.includes(item.id),
  );

  const pricingDisplay =
    product.pricingKind === "QUOTATION"
      ? "Quotation on request"
      : formatPkrFromPaisa(product.pricePaisa);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title={product.name}
        description={`Slug · ${product.slug}`}
        actions={
          <>
            <AdminLinkButton href={`/admin/products/${product.id}/edit`}>
              Edit Product Details
            </AdminLinkButton>
            <AdminLinkButton href="/admin/products" variant="secondary">
              Back
            </AdminLinkButton>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(18rem,0.9fr)] lg:items-start">
        <div className="space-y-4">
          <AdminDetailSection title="Media">
            <ProductImageManager
              productId={product.id}
              initialImages={images}
            />
          </AdminDetailSection>

          <AdminDetailSection title="Status">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={product.status} />
                <StatusBadge status={product.availability} />
                <span className="text-muted-foreground text-sm">
                  {humanizeAdminStatusLabel(product.pricingKind)} pricing
                </span>
              </div>
              <AdminLinkButton
                href={`/admin/products/${product.id}/edit`}
                className="shrink-0"
              >
                Edit Product Details
              </AdminLinkButton>
            </div>
            <p className="text-muted-foreground text-sm">
              Catalog fields below are read-only on this page. Use Edit Product
              Details to change title, description, pricing, and other metadata.
            </p>
          </AdminDetailSection>

          <AdminDetailSection title="Catalog">
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="Pricing">
                {pricingDisplay}
              </AdminDetailField>
              <AdminDetailField label="Sizes">
                {product.sizes.length > 0 ? product.sizes.join(", ") : "—"}
              </AdminDetailField>
              <AdminDetailField label="Description" className="sm:col-span-2">
                <span className="whitespace-pre-wrap">
                  {product.description}
                </span>
              </AdminDetailField>
              <AdminDetailField
                label="Specifications"
                className="sm:col-span-2"
              >
                <span className="whitespace-pre-wrap">
                  {product.specifications?.trim() || "—"}
                </span>
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="SEO">
            <dl className="grid gap-4 sm:grid-cols-2">
              <AdminDetailField label="SEO title">
                {product.seoTitle ?? "—"}
              </AdminDetailField>
              <AdminDetailField label="SEO description">
                {product.seoDescription ?? "—"}
              </AdminDetailField>
            </dl>
          </AdminDetailSection>

          <AdminDetailSection title="Related products">
            {related.length > 0 ? (
              <ul className="space-y-2 text-sm">
                {related.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/admin/products/${item.id}`}
                      className="text-foreground hover:underline"
                    >
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">
                No related products linked yet. Use the panel on the right to
                manage relationships.
              </p>
            )}
          </AdminDetailSection>
        </div>

        <div className="space-y-4 lg:sticky lg:top-16 lg:self-start">
          <AdminDetailSection title="Lifecycle">
            <p className="text-muted-foreground text-sm">
              Status changes only through these actions — not the edit form.
            </p>
            <ProductLifecycleControls product={product} />
          </AdminDetailSection>

          <AdminDetailSection title="Manage related">
            <RelatedProductsForm product={product} options={relatedOptions} />
          </AdminDetailSection>
        </div>
      </div>
    </div>
  );
}
