import { ReelCarousel } from "@/components/storefront/home/reel-carousel";

export function ReelShowcase() {
  return (
    <section className="mx-auto max-w-7xl overflow-x-hidden px-4 py-20 md:px-8 md:py-28">
      <div className="mb-10 md:mb-12">
        <p className="text-brand-espresso/55 text-[0.7rem] tracking-[0.28em] uppercase">
          Reel showcase
        </p>
        <h2 className="font-display text-brand-espresso mt-2 text-4xl md:text-5xl">
          Moments from the making
        </h2>
      </div>
      <ReelCarousel />
    </section>
  );
}
