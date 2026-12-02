import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/storefront/empty-state";
import { ProductCard } from "@/components/storefront/product-card";
import { STOREFRONT_CATEGORIES } from "@/modules/storefront/catalog/categories";
import { searchPublishedProducts } from "@/modules/storefront/catalog/products";
import {
  NOINDEX_FOLLOW,
  buildPageMetadata,
} from "@/modules/storefront/seo/metadata";

/** Published search must not serve a statically cached result set. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Search",
  description: "Search published Mehmooda Aftab collections and pieces.",
  pathname: "/search",
  robots: NOINDEX_FOLLOW,
});

type PageProps = {
  searchParams: Promise<{ q?: string }>;
};

const MIN_QUERY = 2;
const MAX_QUERY = 120;

export default async function SearchPage({ searchParams }: PageProps) {
  const { q } = await searchParams;
  const query = (q ?? "").trim();
  const normalized = query.toLowerCase();
  const queryValid = query.length >= MIN_QUERY && query.length <= MAX_QUERY;

  const categories = normalized
    ? STOREFRONT_CATEGORIES.filter(
        (category) =>
          category.name.toLowerCase().includes(normalized) ||
          category.tagline.toLowerCase().includes(normalized),
      )
    : STOREFRONT_CATEGORIES;

  const products = queryValid ? await searchPublishedProducts(query) : [];

  const showEmpty =
    query.length > 0 && categories.length === 0 && products.length === 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-10 max-w-2xl space-y-3">
        <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
          Search
        </p>
        <h1 className="font-display text-4xl text-stone-900 md:text-5xl">
          {query ? `Results for “${query}”` : "Search the atelier"}
        </h1>
        <p className="text-sm text-stone-600">
          Search published pieces by name, description, fabric code, or
          collection. Inventory quantities are not shown.
        </p>
      </div>

      <form className="mb-12 max-w-xl" action="/search" method="get">
        <label className="flex flex-col gap-2 text-sm text-stone-700">
          Search
          <input
            name="q"
            defaultValue={query}
            minLength={MIN_QUERY}
            maxLength={MAX_QUERY}
            placeholder="Collections, fabrics, cloth codes"
            className="border border-stone-300 bg-transparent px-4 py-3 outline-none focus:border-stone-900"
          />
        </label>
        {query.length > 0 && !queryValid ? (
          <p className="mt-2 text-xs text-stone-500">
            Enter {MIN_QUERY}–{MAX_QUERY} characters to search published
            products.
          </p>
        ) : null}
      </form>

      {showEmpty ? (
        <EmptyState
          title="No matches found"
          description="Try another term, or browse collections while new pieces are prepared."
          primaryHref="/collections/new-arrivals"
          primaryLabel="New arrivals"
          secondaryHref="/atelier"
          secondaryLabel="The atelier"
        />
      ) : null}

      {categories.length > 0 ? (
        <section className="mb-14">
          <h2 className="font-display mb-5 text-2xl text-stone-900">
            Collections
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <li key={category.slug}>
                <Link
                  href={category.href}
                  className="bg-card block border border-stone-200 px-5 py-6 transition-colors duration-200 ease-out hover:border-stone-400 motion-reduce:transition-none"
                >
                  <p className="font-display text-2xl">{category.name}</p>
                  <p className="mt-2 text-sm text-stone-600">
                    {category.tagline}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {products.length > 0 ? (
        <section>
          <h2 className="font-display mb-5 text-2xl text-stone-900">
            Published pieces
          </h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {products.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
