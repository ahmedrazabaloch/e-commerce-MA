import Link from "next/link";

type EmptyStateProps = {
  title: string;
  description: string;
  primaryHref?: string;
  primaryLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
};

export function EmptyState({
  title,
  description,
  primaryHref,
  primaryLabel,
  secondaryHref,
  secondaryLabel,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-start gap-4 border border-stone-200 bg-[#f7f3ec] px-6 py-10 md:px-10">
      <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
        Coming soon
      </p>
      <h2 className="font-display text-3xl text-stone-900 md:text-4xl">
        {title}
      </h2>
      <p className="max-w-xl text-sm leading-relaxed text-stone-600">
        {description}
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        {primaryHref && primaryLabel ? (
          <Link
            href={primaryHref}
            className="bg-stone-900 px-5 py-2.5 text-xs tracking-[0.18em] text-[#f7f3ec] uppercase"
          >
            {primaryLabel}
          </Link>
        ) : null}
        {secondaryHref && secondaryLabel ? (
          <Link
            href={secondaryHref}
            className="border border-stone-300 px-5 py-2.5 text-xs tracking-[0.18em] text-stone-800 uppercase"
          >
            {secondaryLabel}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
