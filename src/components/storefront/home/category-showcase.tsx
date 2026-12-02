import Link from "next/link";
import { EditorialPanel } from "@/components/storefront/editorial-panel";
import { STOREFRONT_CATEGORIES } from "@/modules/storefront/catalog/categories";

export function CategoryShowcase() {
  const categories = STOREFRONT_CATEGORIES.filter(
    (category) => category.slug !== "new-arrivals",
  );

  return (
    <section className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-28">
      <div className="mb-10 flex flex-col gap-3 md:mb-14 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
            Collections
          </p>
          <h2 className="font-display mt-2 text-4xl text-stone-900 md:text-5xl">
            Shop by world
          </h2>
        </div>
        <p className="max-w-md text-sm leading-relaxed text-stone-600">
          From luxury prêt to home textiles — each category is a considered
          chapter of the Mehmooda Aftab wardrobe and living room.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-5">
        {categories.map((category, index) => (
          <Link
            key={category.slug}
            href={category.href}
            className="group animate-in fade-in block duration-700"
            style={{ animationDelay: `${index * 60}ms` }}
          >
            <EditorialPanel
              tone={category.panelTone}
              className="aspect-[3/4] transition-transform duration-500 group-hover:-translate-y-1"
            >
              <h3 className="font-display text-2xl">{category.name}</h3>
              <p className="mt-2 text-xs opacity-75">{category.tagline}</p>
            </EditorialPanel>
          </Link>
        ))}
      </div>
    </section>
  );
}
