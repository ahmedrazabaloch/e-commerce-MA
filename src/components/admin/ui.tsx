import { cn } from "@/lib/utils";

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl tracking-tight text-stone-900 sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm text-stone-600">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminPanel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-sm border border-stone-300/80 bg-[#faf7f1] p-4 sm:p-6",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function AdminButton({
  className,
  variant = "primary",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-sm px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" &&
          "bg-stone-900 text-stone-50 hover:bg-stone-800",
        variant === "secondary" &&
          "border border-stone-400 bg-transparent text-stone-800 hover:bg-stone-200/50",
        variant === "danger" && "bg-rose-900 text-rose-50 hover:bg-rose-800",
        variant === "ghost" && "text-stone-700 hover:bg-stone-200/60",
        className,
      )}
      {...props}
    />
  );
}

export function AdminField({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-stone-800">
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-stone-500">{hint}</p> : null}
    </div>
  );
}

export const adminInputClass =
  "w-full rounded-sm border border-stone-400/70 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-stone-700";

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "PUBLISHED"
      ? "bg-emerald-100 text-emerald-900"
      : status === "DRAFT"
        ? "bg-amber-100 text-amber-950"
        : status === "ARCHIVED"
          ? "bg-stone-200 text-stone-700"
          : "bg-sky-100 text-sky-950";
  return (
    <span
      className={cn(
        "inline-flex rounded-sm px-2 py-0.5 text-xs font-medium tracking-wide",
        tone,
      )}
    >
      {status}
    </span>
  );
}
