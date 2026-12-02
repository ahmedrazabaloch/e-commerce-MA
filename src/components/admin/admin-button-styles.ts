import { cn } from "@/lib/utils";

export type AdminButtonVariant = "primary" | "secondary" | "danger" | "ghost";

/**
 * Shared CTA surface styles for AdminButton and AdminLinkButton.
 * Keep Link and button chrome identical so pages can migrate without visual drift.
 */
export function adminButtonClassName(
  variant: AdminButtonVariant = "primary",
  className?: string,
): string {
  return cn(
    "inline-flex items-center justify-center rounded-sm px-3.5 py-2 text-sm font-medium transition-[background-color,color,border-color,opacity,transform] duration-200 ease-out disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none",
    variant === "primary" &&
      "bg-primary text-primary-foreground hover:opacity-90",
    variant === "secondary" &&
      "border-border text-foreground hover:bg-secondary border bg-transparent",
    variant === "danger" &&
      "bg-destructive text-primary-foreground hover:opacity-90",
    variant === "ghost" && "text-foreground hover:bg-secondary/80",
    className,
  );
}
