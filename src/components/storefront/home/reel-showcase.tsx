const REELS = [
  { title: "Embroidery close-up", tone: "bg-[#e7dfd2]" },
  { title: "Dupatta movement", tone: "bg-[#2a2623] text-[#f4efe6]" },
  { title: "Atelier table", tone: "bg-[#d7ddd4]" },
  { title: "Bridal detail", tone: "bg-[#ead9cf]" },
];

export function ReelShowcase() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-28">
      <div className="mb-10 md:mb-12">
        <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
          Reel showcase
        </p>
        <h2 className="font-display mt-2 text-4xl text-stone-900 md:text-5xl">
          Moments from the making
        </h2>
      </div>
      <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-4 md:gap-5 md:overflow-visible">
        {REELS.map((reel, index) => (
          <article
            key={reel.title}
            className={`relative min-w-[70%] snap-center md:min-w-0 ${reel.tone} animate-in fade-in aspect-[9/16] duration-700`}
            style={{ animationDelay: `${index * 80}ms` }}
          >
            <div className="absolute inset-5 border border-current/15" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <span className="flex size-12 items-center justify-center rounded-full border border-current/40 text-[0.65rem] tracking-[0.2em] uppercase">
                Play
              </span>
              <p className="font-display text-xl">{reel.title}</p>
              <p className="text-xs opacity-70">Preview frame</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
