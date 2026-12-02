import type { ReactNode } from "react";

type ContentPageProps = {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
};

export function ContentPage({
  eyebrow,
  title,
  description,
  children,
}: ContentPageProps) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8 md:py-16">
      <div className="mb-10 max-w-2xl space-y-3">
        <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
          {eyebrow}
        </p>
        <h1 className="font-display text-4xl text-stone-900 md:text-6xl">
          {title}
        </h1>
        <p className="text-sm leading-relaxed text-stone-600">{description}</p>
      </div>
      {children}
    </div>
  );
}
