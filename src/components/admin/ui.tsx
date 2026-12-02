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
        <h1 className="font-display text-foreground text-3xl tracking-tight sm:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="text-muted-foreground mt-2 max-w-2xl text-sm">
            {description}
          </p>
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
        "border-border bg-card text-card-foreground rounded-sm border p-4 sm:p-6",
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
          "bg-primary text-primary-foreground hover:opacity-90",
        variant === "secondary" &&
          "border-border text-foreground hover:bg-secondary border bg-transparent",
        variant === "danger" &&
          "bg-destructive text-primary-foreground hover:opacity-90",
        variant === "ghost" && "text-foreground hover:bg-secondary/80",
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
      <label htmlFor={htmlFor} className="text-foreground text-sm font-medium">
        {label}
      </label>
      {children}
      {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
    </div>
  );
}

export const adminInputClass =
  "border-input bg-background text-foreground focus:border-ring focus:ring-ring/40 w-full rounded-sm border px-3 py-2 text-sm outline-none focus:ring-1";

export function StatusBadge({ status }: { status: string }) {
  const tone =
    status === "PUBLISHED" || status === "CONFIRMED" || status === "ACCEPTED"
      ? "bg-emerald-100 text-emerald-900"
      : status === "DRAFT" || status === "PENDING"
        ? "bg-secondary text-foreground"
        : status === "ARCHIVED" ||
            status === "REJECTED" ||
            status === "CANCELLED"
          ? "bg-muted text-muted-foreground"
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
