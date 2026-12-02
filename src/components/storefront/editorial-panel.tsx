import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { StorefrontCategory } from "@/modules/storefront/catalog/types";

const TONE_CLASS: Record<StorefrontCategory["panelTone"], string> = {
  ivory: "bg-[#f4efe6] text-stone-800",
  sand: "bg-[#e7dfd2] text-stone-800",
  rose: "bg-[#e9d8d4] text-stone-800",
  ink: "bg-[#2a2623] text-[#f4efe6]",
  sage: "bg-[#d7ddd4] text-stone-800",
  blush: "bg-[#ead9cf] text-stone-800",
};

type EditorialPanelProps = {
  tone: StorefrontCategory["panelTone"];
  label?: string;
  className?: string;
  children?: ReactNode;
};

export function EditorialPanel({
  tone,
  label,
  className,
  children,
}: EditorialPanelProps) {
  return (
    <div
      className={cn(
        "relative flex aspect-[3/4] w-full items-end overflow-hidden",
        TONE_CLASS[tone],
        className,
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-6 border border-current/15"
      />
      <div className="relative z-10 w-full p-5 md:p-6">
        {label ? (
          <p className="text-[0.7rem] tracking-[0.28em] uppercase opacity-80">
            {label}
          </p>
        ) : null}
        {children}
      </div>
    </div>
  );
}
