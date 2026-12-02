import { cn } from "@/lib/utils";

/**
 * Shared empty / no-results message for admin lists (Phase A primitive).
 */
export function AdminEmptyState({
  message,
  title,
  className,
}: {
  message: string;
  title?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "text-muted-foreground px-4 py-10 text-center text-sm",
        className,
      )}
      role="status"
    >
      {title ? (
        <p className="text-foreground mb-1 font-medium">{title}</p>
      ) : null}
      <p>{message}</p>
    </div>
  );
}
