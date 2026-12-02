import Link from "next/link";

export function BrandExperience() {
  return (
    <section className="bg-secondary border-t border-stone-200">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-2 md:items-center md:px-8 md:py-28">
        <div className="bg-primary order-2 min-h-[20rem] md:order-1">
          <div className="text-primary-foreground flex h-full min-h-[20rem] items-end p-8">
            <p className="font-display text-3xl leading-tight md:text-4xl">
              Embroidery with intention.
              <br />
              Luxury without noise.
            </p>
          </div>
        </div>
        <div className="order-1 space-y-5 md:order-2">
          <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
            Brand experience
          </p>
          <h2 className="font-display text-4xl text-stone-900 md:text-5xl">
            Mehmooda Aftab
          </h2>
          <p className="text-sm leading-relaxed text-stone-600">
            We design for women who want presence without spectacle — pure
            fabrics, dimensional handwork, and finishing that respects the
            wearer. From festive ensembles to home textiles, every piece is
            shaped in our Karachi atelier.
          </p>
          <Link
            href="/about"
            className="inline-flex text-xs tracking-[0.2em] text-stone-800 uppercase underline-offset-4 hover:underline"
          >
            Read our story
          </Link>
        </div>
      </div>
    </section>
  );
}
