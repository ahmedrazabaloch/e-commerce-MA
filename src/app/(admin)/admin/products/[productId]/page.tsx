import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductImageManager } from "@/components/admin/product-image-manager";
import { ProductLifecycleControls } from "@/components/admin/product-lifecycle-controls";
import { RelatedProductsForm } from "@/components/admin/related-products-form";
import {
  AdminPageHeader,
  AdminPanel,
  StatusBadge,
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

  return (
    <div>
      <AdminPageHeader
        title={product.name}
        description={`Slug ${product.slug}`}
        actions={
          <>
            <Link
              href={`/admin/products/${product.id}/edit`}
              className="bg-primary text-primary-foreground inline-flex rounded-sm px-3.5 py-2 text-sm hover:opacity-90"
            >
              Edit
            </Link>
            <Link
              href="/admin/products"
              className="border-border text-foreground hover:bg-secondary inline-flex rounded-sm border px-3.5 py-2 text-sm"
            >
              Back
            </Link>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <AdminPanel>
          <div className="mb-8">
            <ProductImageManager
              productId={product.id}
              initialImages={images}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={product.status} />
            <span className="text-sm text-stone-600">
              {product.availability.replaceAll("_", " ")}
            </span>
          </div>

          <dl className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs tracking-[0.14em] text-stone-500 uppercase">
                Pricing
              </dt>
              <dd className="mt-1 text-stone-900">
                {product.pricingKind === "QUOTATION"
                  ? "Quotation on request"
                  : formatPkrFromPaisa(product.pricePaisa)}
              </dd>
            </div>
            <div>
              <dt className="text-xs tracking-[0.14em] text-stone-500 uppercase">
                Sizes
              </dt>
              <dd className="mt-1 text-stone-900">
                {product.sizes.length > 0 ? product.sizes.join(", ") : "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs tracking-[0.14em] text-stone-500 uppercase">
                Description
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-stone-800">
                {product.description}
              </dd>
            </div>
            {product.specifications ? (
              <div className="sm:col-span-2">
                <dt className="text-xs tracking-[0.14em] text-stone-500 uppercase">
                  Specifications
                </dt>
                <dd className="mt-1 whitespace-pre-wrap text-stone-800">
                  {product.specifications}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs tracking-[0.14em] text-stone-500 uppercase">
                SEO title
              </dt>
              <dd className="mt-1 text-stone-800">{product.seoTitle ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs tracking-[0.14em] text-stone-500 uppercase">
                SEO description
              </dt>
              <dd className="mt-1 text-stone-800">
                {product.seoDescription ?? "—"}
              </dd>
            </div>
          </dl>

          {related.length > 0 ? (
            <div className="mt-8">
              <h2 className="font-display text-2xl text-stone-900">Related</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {related.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={`/admin/products/${item.id}`}
                      className="text-stone-800 hover:underline"
                    >
                      {item.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </AdminPanel>

        <div className="space-y-6">
          <AdminPanel>
            <h2 className="font-display text-2xl text-stone-900">Lifecycle</h2>
            <p className="mt-2 text-sm text-stone-600">
              Status changes only through these actions — not the edit form.
            </p>
            <div className="mt-4">
              <ProductLifecycleControls product={product} />
            </div>
          </AdminPanel>

          <AdminPanel>
            <h2 className="font-display text-2xl text-stone-900">
              Related products
            </h2>
            <div className="mt-4">
              <RelatedProductsForm product={product} options={relatedOptions} />
            </div>
          </AdminPanel>
        </div>
      </div>
    </div>
  );
}
