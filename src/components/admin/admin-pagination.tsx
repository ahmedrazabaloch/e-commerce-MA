import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Shared prev / next pagination for admin list pages (Phase A primitive).
 * Hrefs are supplied by callers — no routing or query logic here.
 */
export function AdminPagination({
  page,
  hasPrevious,
  hasNext,
  previousHref,
  nextHref,
  className,
  showPageLabel = true,
}: {
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  previousHref?: string;
  nextHref?: string;
  className?: string;
  showPageLabel?: boolean;
}) {
  if (!hasPrevious && !hasNext && !showPageLabel) {
    return null;
  }

  return (
    <div
      className={cn(
        "mt-4 flex items-center justify-between gap-3 text-sm",
        className,
      )}
    >
      {hasPrevious && previousHref ? (
        <Link
          href={previousHref}
          className="text-foreground underline-offset-2 hover:underline"
        >
          Previous
        </Link>
      ) : (
        <span />
      )}
      {showPageLabel ? (
        <span className="text-muted-foreground">Page {page}</span>
      ) : (
        <span />
      )}
      {hasNext && nextHref ? (
        <Link
          href={nextHref}
          className="text-foreground underline-offset-2 hover:underline"
        >
          Next
        </Link>
      ) : (
        <span />
      )}
    </div>
  );
}
