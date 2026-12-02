import type { FormHTMLAttributes, ReactNode } from "react";
import { AdminPanel } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

type AdminFilterBarProps = {
  children: ReactNode;
  className?: string;
} & Omit<FormHTMLAttributes<HTMLFormElement>, "className" | "children">;

/**
 * Shared filter / search chrome for admin list GET forms (Phase A primitive).
 * Fields and query params remain page-owned; this only standardizes layout.
 */
export function AdminFilterBar({
  children,
  className,
  method = "get",
  ...formProps
}: AdminFilterBarProps) {
  return (
    <AdminPanel className={cn("mb-6", className)}>
      <form
        method={method}
        className="flex flex-wrap items-end gap-3"
        {...formProps}
      >
        {children}
      </form>
    </AdminPanel>
  );
}
