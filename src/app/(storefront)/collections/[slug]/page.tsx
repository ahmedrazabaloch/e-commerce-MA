import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/storefront/product-grid";
import {
  getCategoryBySlug,
  STOREFRONT_CATEGORIES,
} from "@/modules/storefront/catalog/categories";
import { getPublishedProducts } from "@/modules/storefront/catalog/products";
import { buildBreadcrumbJsonLd } from "@/modules/storefront/seo/json-ld";
import { JsonLdScript } from "@/modules/storefront/seo/json-ld-script";
import {
  NOINDEX_NOFOLLOW,
  buildPageMetadata,
} from "@/modules/storefront/seo/metadata";

/** Always read live published catalog — never serve stale draft/archive state. */
export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) {
    return {
      title: "Collection",
      robots: NOINDEX_NOFOLLOW,
    };
  }
  return buildPageMetadata({
    title: category.name,
    description: category.tagline,
    pathname: category.href,
  });
}

export default async function CollectionPage({ params }: PageProps) {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);
  if (!category) {
    notFound();
  }

  const products = await getPublishedProducts(category.slug);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <JsonLdScript
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: category.name, path: category.href },
        ])}
      />
      <div className="mb-10 max-w-2xl space-y-3">
        <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
          Collection
        </p>
        <h1 className="font-display text-4xl text-stone-900 md:text-6xl">
          {category.name}
        </h1>
        <p className="text-sm leading-relaxed text-stone-600">
          {category.tagline}
        </p>
      </div>

      <nav
        aria-label="Categories"
        className="mb-10 flex gap-2 overflow-x-auto pb-2"
      >
        {STOREFRONT_CATEGORIES.map((item) => (
          <Link
            key={item.slug}
            href={item.href}
            className={`shrink-0 border px-4 py-2 text-[0.68rem] tracking-[0.16em] uppercase ${
              item.slug === category.slug
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-foreground"
            }`}
          >
            {item.name}
          </Link>
        ))}
      </nav>

      <ProductGrid
        products={products}
        emptyTitle={`No published ${category.name.toLowerCase()} yet`}
        emptyDescription="This collection page is live and ready. When products are published to the catalog, they will appear in this grid with imagery, fabric notes, and pricing or quotation indicators."
      />
    </div>
  );
}
