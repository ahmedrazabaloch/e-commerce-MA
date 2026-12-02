import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/storefront/product-detail";
import {
  getRelatedProducts,
  resolveProductForDetail,
} from "@/modules/storefront/catalog/products";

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
    return { title: "Product", robots: { index: false, follow: false } };
  }
  if (product.isDemoFixture) {
    return {
      title: `${product.name} (Preview)`,
      description: product.description,
      robots: { index: false, follow: false },
    };
  }

  const title = product.seoTitle?.trim() || product.name;
  const description =
    product.seoDescription?.trim() || product.description.slice(0, 160);
  const primaryImage = product.primaryImageUrl;

  return {
    title,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title,
      description,
      url: `/products/${product.slug}`,
      images: primaryImage ? [{ url: primaryImage }] : undefined,
    },
    robots: { index: true, follow: true },
  };
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;
  const product = await resolveProductForDetail(slug);
  if (!product) {
    notFound();
  }

  const related = await getRelatedProducts(product);

  return <ProductDetail product={product} related={related} />;
}
