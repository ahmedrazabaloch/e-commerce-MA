import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/storefront/product-detail";
import { getCategoryBySlug } from "@/modules/storefront/catalog/categories";
import {
  getRelatedProducts,
  resolveProductForDetail,
} from "@/modules/storefront/catalog/products";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
} from "@/modules/storefront/seo/json-ld";
import { JsonLdScript } from "@/modules/storefront/seo/json-ld-script";
import {
  NOINDEX_NOFOLLOW,
  buildPageMetadata,
} from "@/modules/storefront/seo/metadata";

/** Always resolve against live PUBLISHED rows — never cache unpublished PDPs. */
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await resolveProductForDetail(slug);
  if (!product) {
    return { title: "Product", robots: NOINDEX_NOFOLLOW };
  }
  if (product.isDemoFixture) {
    return buildPageMetadata({
      title: `${product.name} (Preview)`,
      description: product.description.slice(0, 160),
      pathname: `/products/${product.slug}`,
      robots: NOINDEX_NOFOLLOW,
      imagePath: product.primaryImageUrl,
      imageAlt: product.name,
    });
  }

  const title = product.seoTitle?.trim() || product.name;
  const description =
    product.seoDescription?.trim() || product.description.slice(0, 160);
  const path = `/products/${product.slug}`;
  const primaryImage = product.primaryImageUrl;
  const primaryAlt =
    product.images.find((image) => image.isPrimary)?.alt ??
    product.images[0]?.alt ??
    product.name;

  return buildPageMetadata({
    title,
    description,
    pathname: path,
    imagePath: primaryImage,
    imageAlt: primaryAlt,
  });
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await resolveProductForDetail(slug);
  if (!product) {
    notFound();
  }

  const related = await getRelatedProducts(product);
  const category = getCategoryBySlug(product.categorySlug);

  const breadcrumb = buildBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    ...(category ? [{ name: category.name, path: category.href }] : []),
    { name: product.name, path: `/products/${product.slug}` },
  ]);

  return (
    <>
      <JsonLdScript data={breadcrumb} />
      {!product.isDemoFixture ? (
        <JsonLdScript data={buildProductJsonLd(product)} />
      ) : null}
      <ProductDetail product={product} related={related} />
    </>
  );
}
