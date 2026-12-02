import { ReelCarousel } from "@/components/storefront/home/reel-carousel";
import type { ReelSlide } from "@/modules/storefront/home/reels";

type ReelShowcaseProps = {
  slides: readonly ReelSlide[];
};

export function ReelShowcase({ slides }: ReelShowcaseProps) {
  return (
    <section className="mx-auto max-w-7xl overflow-x-hidden px-4 py-20 md:px-8 md:py-28">
      <div className="mb-10 md:mb-12">
        <p className="text-muted-foreground text-[0.7rem] tracking-[0.28em] uppercase">
          Reel showcase
        </p>
        <h2 className="font-display text-brand-espresso mt-2 text-4xl md:text-5xl">
          Moments from the making
        </h2>
      </div>
      <ReelCarousel slides={slides} />
    </section>
  );
}
