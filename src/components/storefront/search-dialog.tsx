"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { useStorefront } from "@/components/storefront/store-provider";
import { STOREFRONT_CATEGORIES } from "@/modules/storefront/catalog/categories";

/**
 * Instant collection suggestions only. Published product search runs on
 * `/search` against the database — this dialog never lists demo fixtures as
 * live inventory.
 */
export function SearchDialog() {
  const { searchOpen, setSearchOpen } = useStorefront();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const categories = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return STOREFRONT_CATEGORIES.slice(0, 4);
    }

    return STOREFRONT_CATEGORIES.filter(
      (category) =>
        category.name.toLowerCase().includes(normalized) ||
        category.tagline.toLowerCase().includes(normalized),
    );
  }, [query]);

  if (!searchOpen) {
    return null;
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    setSearchOpen(false);
    router.push(value ? `/search?q=${encodeURIComponent(value)}` : "/search");
  }

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        className="animate-in fade-in absolute inset-0 bg-stone-950/40 duration-300 ease-out motion-reduce:animate-none"
        aria-label="Close search"
        onClick={() => setSearchOpen(false)}
      />
      <div className="animate-in slide-in-from-top border-border bg-background absolute inset-x-0 top-0 border-b px-4 py-5 shadow-lg duration-300 ease-out motion-reduce:animate-none md:px-8">
        <form
          onSubmit={onSubmit}
          className="mx-auto flex max-w-3xl items-center gap-3"
        >
          <Search className="size-5 text-stone-500" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search collections, fabrics, or pieces"
            className="font-display w-full border-0 bg-transparent py-3 text-2xl text-stone-900 outline-none placeholder:text-stone-400"
            aria-label="Search"
          />
          <button
            type="button"
            aria-label="Close search"
            onClick={() => setSearchOpen(false)}
            className="p-2"
          >
            <X className="size-5" />
          </button>
        </form>

        <div className="mx-auto mt-6 max-w-3xl space-y-6">
          {categories.length === 0 ? (
            <p className="text-sm text-stone-600">
              No matching collections. Press enter to search published pieces,
              or browse the atelier while new work is prepared.
            </p>
          ) : (
            <div>
              <p className="mb-3 text-[0.65rem] tracking-[0.24em] text-stone-500 uppercase">
                Collections
              </p>
              <ul className="space-y-2">
                {categories.map((category) => (
                  <li key={category.slug}>
                    <Link
                      href={category.href}
                      className="block py-1 text-stone-800 transition-colors duration-200 ease-out hover:text-stone-950 motion-reduce:transition-none"
                      onClick={() => setSearchOpen(false)}
                    >
                      {category.name}
                    </Link>
                  </li>
                ))}
              </ul>
              {query.trim().length >= 2 ? (
                <p className="mt-4 text-xs text-stone-500">
                  Press enter to search published products for “{query.trim()}”.
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
