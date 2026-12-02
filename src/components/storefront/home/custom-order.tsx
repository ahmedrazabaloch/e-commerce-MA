import Link from "next/link";

export function CustomOrderSection() {
  return (
    <section className="bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-2 md:items-center md:px-8 md:py-28">
        <div className="space-y-5">
          <p className="text-[0.7rem] tracking-[0.28em] uppercase opacity-70">
            Custom order
          </p>
          <h2 className="font-display text-4xl md:text-5xl">
            Designed around your occasion.
          </h2>
          <p className="text-primary-foreground/75 max-w-md text-sm leading-relaxed">
            Share your vision — fabric preferences, embroidery mood, and
            timeline. Our team responds with a considered quotation. Online
            payment is not offered on this form yet.
          </p>
          <Link
            href="/custom-order"
            className="bg-background text-foreground inline-flex px-6 py-3 text-xs tracking-[0.2em] uppercase"
          >
            Start a custom request
          </Link>
        </div>
        <div className="bg-secondary min-h-[18rem] p-8 text-stone-800 md:min-h-[22rem]">
          <div className="flex h-full flex-col justify-between border border-stone-900/10 p-6">
            <p className="text-[0.65rem] tracking-[0.24em] uppercase">
              What we craft
            </p>
            <ul className="font-display space-y-3 text-2xl md:text-3xl">
              <li>Bridal ensembles</li>
              <li>Formal edits</li>
              <li>Mini-me coordinates</li>
              <li>Home textile stories</li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
