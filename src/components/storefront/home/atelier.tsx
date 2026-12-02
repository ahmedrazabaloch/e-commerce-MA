import Link from "next/link";

export function AtelierSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-28">
      <div className="bg-background grid gap-8 border border-stone-200 p-8 md:grid-cols-[1.1fr_0.9fr] md:p-12">
        <div className="space-y-5">
          <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
            The Atelier
          </p>
          <h2 className="font-display text-4xl text-stone-900 md:text-5xl">
            Private appointments in Karachi.
          </h2>
          <p className="max-w-lg text-sm leading-relaxed text-stone-600">
            Visit by appointment for fittings, bridal consultations, and fabric
            selections. Booking confirms interest — final scheduling is
            coordinated by our client care team.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/book-appointment"
              className="bg-primary text-primary-foreground px-6 py-3 text-xs tracking-[0.2em] uppercase"
            >
              Book appointment
            </Link>
            <Link
              href="/atelier"
              className="border border-stone-300 px-6 py-3 text-xs tracking-[0.2em] text-stone-800 uppercase"
            >
              Atelier details
            </Link>
          </div>
        </div>
        <div className="bg-muted p-8">
          <div className="flex h-full min-h-[14rem] flex-col justify-end border border-stone-900/10 p-6">
            <p className="text-[0.65rem] tracking-[0.24em] text-stone-600 uppercase">
              Address
            </p>
            <p className="font-display mt-3 text-2xl text-stone-900">
              7-C Lane 6, DHA Phase 6
              <br />
              Bukhari Commercial, Karachi
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
