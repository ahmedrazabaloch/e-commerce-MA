"use client";

import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";
import type { ReactElement } from "react";
import { cn } from "@/lib/utils";
import {
  TOAST_DISMISS_CLASS,
  TOAST_ENTER_CLASS,
  TOAST_EXIT_CLASS,
  TOAST_ICON_CLASS,
  TOAST_ITEM_BASE_CLASS,
  TOAST_VARIANT_CLASS,
} from "./toast-styles";
import type { ToastRecord, ToastVariant } from "./toast-types";

const VARIANT_ICON: Record<
  ToastVariant,
  (props: { className?: string; "aria-hidden"?: boolean }) => ReactElement
> = {
  SUCCESS: (props) => <CheckCircle2 {...props} />,
  ERROR: (props) => <AlertCircle {...props} />,
  WARNING: (props) => <AlertTriangle {...props} />,
  INFO: (props) => <Info {...props} />,
};

export function ToastItem({
  toast,
  exiting = false,
  onDismiss,
  onPause,
  onResume,
}: {
  toast: ToastRecord;
  exiting?: boolean;
  onDismiss: (id: string) => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
}) {
  const Icon = VARIANT_ICON[toast.variant];

  return (
    <div
      data-toast-id={toast.id}
      data-toast-variant={toast.variant}
      data-toast-phase={exiting ? "exit" : "enter"}
      aria-hidden="true"
      className={cn(
        TOAST_ITEM_BASE_CLASS,
        TOAST_VARIANT_CLASS[toast.variant],
        exiting ? TOAST_EXIT_CLASS : TOAST_ENTER_CLASS,
      )}
      onMouseEnter={() => {
        if (!exiting) {
          onPause(toast.id);
        }
      }}
      onMouseLeave={() => {
        if (!exiting) {
          onResume(toast.id);
        }
      }}
      onFocusCapture={() => {
        if (!exiting) {
          onPause(toast.id);
        }
      }}
      onBlurCapture={(event) => {
        if (exiting) {
          return;
        }
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          onResume(toast.id);
        }
      }}
    >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          TOAST_ICON_CLASS[toast.variant],
        )}
        aria-hidden={true}
      />
      <p className="min-w-0 flex-1 leading-relaxed">{toast.message}</p>
      {toast.dismissible && !exiting ? (
        <button
          type="button"
          className={TOAST_DISMISS_CLASS}
          aria-label="Dismiss notification"
          onClick={() => onDismiss(toast.id)}
        >
          <X className="size-3.5" aria-hidden={true} />
        </button>
      ) : null}
    </div>
  );
}
