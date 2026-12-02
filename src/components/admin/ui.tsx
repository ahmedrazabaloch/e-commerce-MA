import Link from "next/link";
import type { ComponentProps } from "react";
import {
  adminButtonClassName,
  type AdminButtonVariant,
} from "@/components/admin/admin-button-styles";
import {
  adminStatusTone,
  adminStatusToneClass,
  humanizeAdminStatusLabel,
} from "@/components/admin/admin-status";
import { cn } from "@/lib/utils";

export type { AdminButtonVariant };
export { adminButtonClassName } from "@/components/admin/admin-button-styles";
export {
  humanizeAdminStatusLabel,
  adminStatusTone,
} from "@/components/admin/admin-status";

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
  variant?: AdminButtonVariant;
}) {
  return (
    <button className={adminButtonClassName(variant, className)} {...props} />
  );
}

/**
 * Link styled identically to AdminButton — use for primary/secondary navigation CTAs.
 */
export function AdminLinkButton({
  className,
  variant = "primary",
  ...props
}: ComponentProps<typeof Link> & {
  variant?: AdminButtonVariant;
}) {
  return (
    <Link className={adminButtonClassName(variant, className)} {...props} />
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

export function StatusBadge({
  status,
  label,
}: {
  /** Machine enum / status code (unchanged). */
  status: string;
  /** Optional override; defaults to humanizeAdminStatusLabel(status). */
  label?: string;
}) {
  const tone = adminStatusTone(status);
  return (
    <span
      className={cn(
        "inline-flex rounded-sm px-2 py-0.5 text-xs font-medium tracking-wide",
        adminStatusToneClass[tone],
      )}
    >
      {label ?? humanizeAdminStatusLabel(status)}
    </span>
  );
}

/** Section chrome for admin detail pages (Phase D1). */
export function AdminDetailSection({
  title,
  children,
  className,
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <AdminPanel className={cn("space-y-4", className)}>
      <h2 className="text-muted-foreground text-xs font-medium tracking-[0.14em] uppercase">
        {title}
      </h2>
      {children}
    </AdminPanel>
  );
}

/** Labeled field pair for admin detail definition lists. */
export function AdminDetailField({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-muted-foreground text-[0.65rem] font-medium tracking-[0.12em] uppercase">
        {label}
      </dt>
      <dd className="text-foreground mt-1 text-sm leading-relaxed">
        {children}
      </dd>
    </div>
  );
}
