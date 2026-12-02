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
    <div className="border-border bg-background flex flex-col items-start gap-4 border px-6 py-10 md:px-10">
      <p className="text-muted-foreground text-[0.7rem] tracking-[0.28em] uppercase">
        Coming soon
      </p>
      <h2 className="font-display text-foreground text-3xl md:text-4xl">
        {title}
      </h2>
      <p className="text-muted-foreground max-w-xl text-sm leading-relaxed">
        {description}
      </p>
      <div className="flex flex-wrap gap-3 pt-2">
        {primaryHref && primaryLabel ? (
          <Link
            href={primaryHref}
            className="bg-primary text-primary-foreground px-5 py-2.5 text-xs tracking-[0.18em] uppercase"
          >
            {primaryLabel}
          </Link>
        ) : null}
        {secondaryHref && secondaryLabel ? (
          <Link
            href={secondaryHref}
            className="border-border text-foreground border px-5 py-2.5 text-xs tracking-[0.18em] uppercase"
          >
            {secondaryLabel}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
