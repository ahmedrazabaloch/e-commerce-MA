import Link from "next/link";

export function CustomOrderSection() {
  return (
    <section className="bg-[#2a2623] text-[#f4efe6]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-2 md:items-center md:px-8 md:py-28">
        <div className="space-y-5">
          <p className="text-[0.7rem] tracking-[0.28em] uppercase opacity-70">
            Custom order
          </p>
          <h2 className="font-display text-4xl md:text-5xl">
            Designed around your occasion.
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-[#f4efe6]/75">
            Share your vision — fabric preferences, embroidery mood, and
            timeline. Our team responds with a considered quotation. Online
            payment is not offered on this form yet.
          </p>
          <Link
            href="/custom-order"
            className="inline-flex bg-[#f4efe6] px-6 py-3 text-xs tracking-[0.2em] text-stone-900 uppercase"
          >
            Start a custom request
          </Link>
        </div>
        <div className="min-h-[18rem] bg-[#ead9cf] p-8 text-stone-800 md:min-h-[22rem]">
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
