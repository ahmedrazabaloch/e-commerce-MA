import Link from "next/link";
import { HeroCarousel } from "@/components/storefront/home/hero-carousel";
import type { HeroSlide } from "@/modules/storefront/home/hero-slides";

type HomeHeroProps = {
  slides: readonly HeroSlide[];
};

export function HomeHero({ slides }: HomeHeroProps) {
  return (
    <HeroCarousel slides={slides}>
      <div className="mx-auto flex min-h-[78vh] max-w-7xl">
        <div className="animate-in fade-in flex max-w-xl flex-col justify-end gap-8 px-4 pt-16 pb-24 duration-700 md:px-8 md:pt-24 md:pb-28">
          <p className="text-[0.7rem] tracking-[0.35em] uppercase opacity-70">
            Mehmooda Aftab
          </p>
          <h1 className="font-display text-5xl leading-[0.95] tracking-wide md:text-7xl">
            Clothes made to be loved.
          </h1>
          <p className="text-brand-ivory/80 max-w-md text-sm leading-relaxed md:text-base">
            Luxury prêt, formals, bridals, and home textiles from a Karachi
            atelier — embroidery with restraint, silhouettes with presence.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/collections/new-arrivals"
              className="bg-brand-ivory text-brand-espresso px-6 py-3 text-xs tracking-[0.2em] uppercase"
            >
              Explore new arrivals
            </Link>
            <Link
              href="/atelier"
              className="border-brand-ivory/40 text-brand-ivory border px-6 py-3 text-xs tracking-[0.2em] uppercase"
            >
              Visit the atelier
            </Link>
          </div>
        </div>
      </div>
    </HeroCarousel>
  );
}
