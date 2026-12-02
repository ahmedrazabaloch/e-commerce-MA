import Link from "next/link";

export function HomeHero() {
  return (
    <section className="relative isolate overflow-hidden bg-[#2a2623] text-[#f4efe6]">
      <div className="mx-auto grid min-h-[78vh] max-w-7xl lg:grid-cols-[1.05fr_0.95fr]">
        <div className="animate-in fade-in flex flex-col justify-end gap-8 px-4 py-16 duration-700 md:px-8 md:py-24">
          <p className="text-[0.7rem] tracking-[0.35em] uppercase opacity-70">
            Mehmooda Aftab
          </p>
          <h1 className="font-display max-w-xl text-5xl leading-[0.95] tracking-wide md:text-7xl">
            Clothes made to be loved.
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-[#f4efe6]/80 md:text-base">
            Luxury prêt, formals, bridals, and home textiles from a Karachi
            atelier — embroidery with restraint, silhouettes with presence.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/collections/new-arrivals"
              className="bg-[#f4efe6] px-6 py-3 text-xs tracking-[0.2em] text-stone-900 uppercase"
            >
              Explore new arrivals
            </Link>
            <Link
              href="/atelier"
              className="border border-[#f4efe6]/40 px-6 py-3 text-xs tracking-[0.2em] text-[#f4efe6] uppercase"
            >
              Visit the atelier
            </Link>
          </div>
        </div>
        <div className="relative min-h-[42vh] bg-[#ead9cf] lg:min-h-full">
          <div className="absolute inset-8 border border-stone-900/10 md:inset-12" />
          <div className="absolute inset-0 flex items-end p-8 md:p-12">
            <div className="max-w-xs space-y-3 text-stone-800">
              <p className="text-[0.65rem] tracking-[0.28em] uppercase">
                Editorial
              </p>
              <p className="font-display text-3xl leading-tight md:text-4xl">
                Handwork that holds its hush.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
