import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { AdminPanel } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

export type AdminDataTableColumn = {
  key: string;
  header: string;
  className?: string;
};

/**
 * Shared admin data table chrome (Phase A primitive).
 * Callers render row cells; this standardizes thead/tbody spacing and empty state.
 */
export function AdminDataTable({
  columns,
  children,
  emptyMessage = "No results match these filters.",
  isEmpty = false,
  minWidthClassName = "min-w-full",
  className,
}: {
  columns: readonly AdminDataTableColumn[];
  children: React.ReactNode;
  emptyMessage?: string;
  isEmpty?: boolean;
  minWidthClassName?: string;
  className?: string;
}) {
  return (
    <AdminPanel className={cn("overflow-x-auto p-0 sm:p-0", className)}>
      {isEmpty ? (
        <AdminEmptyState message={emptyMessage} />
      ) : (
        <table className={cn("w-full text-left text-sm", minWidthClassName)}>
          <thead className="border-border bg-secondary text-muted-foreground border-b text-xs tracking-[0.12em] uppercase">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={cn("px-4 py-3 font-medium", column.className)}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      )}
    </AdminPanel>
  );
}

export function AdminDataTableRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <tr className={cn("border-border/70 border-b last:border-0", className)}>
      {children}
    </tr>
  );
}

export function AdminDataTableCell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={cn("px-4 py-3", className)}>{children}</td>;
}
