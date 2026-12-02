import Link from "next/link";
import { HeroCarousel } from "@/components/storefront/home/hero-carousel";
import type { HeroSlide } from "@/modules/storefront/home/hero-slides";

type HomeHeroProps = {
  slides: readonly HeroSlide[];
};

export function HomeHero({ slides }: HomeHeroProps) {
  return (
    <HeroCarousel slides={slides}>
      <div className="mx-auto flex min-h-[78vh] max-w-7xl items-end justify-start px-4 pt-12 pb-20 md:px-8 md:pb-24">
        {/*
          Compact bottom-left editorial block — clears carousel controls below
          and keeps the model, silhouette, and embroidery unobstructed.
        */}
        <div className="animate-in fade-in bg-brand-espresso/28 relative z-10 flex w-full max-w-[19.5rem] flex-col gap-3 rounded-sm px-4 py-4 backdrop-blur-[2px] duration-700 sm:max-w-[22.5rem] md:px-5 md:py-5">
          <p className="text-brand-ivory/85 text-[0.65rem] tracking-[0.32em] uppercase">
            Mehmooda Aftab
          </p>
          <h1 className="font-display text-3xl leading-[1.04] tracking-wide sm:text-4xl md:text-[2.5rem]">
            Clothes made to be loved.
          </h1>
          <p className="text-brand-ivory/90 text-xs leading-relaxed sm:text-[0.8125rem]">
            Luxury prêt, formals, bridals, and home textiles from a Karachi
            atelier — embroidery with restraint, silhouettes with presence.
          </p>
          <div className="pt-1">
            <Link
              href="/collections/new-arrivals"
              className="bg-brand-ivory text-brand-espresso hover:bg-brand-champagne inline-block px-5 py-2.5 text-[0.68rem] tracking-[0.2em] uppercase transition-colors"
            >
              Explore new arrivals
            </Link>
          </div>
        </div>
      </div>
    </HeroCarousel>
  );
}
