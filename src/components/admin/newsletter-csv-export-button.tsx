"use client";

import { useState } from "react";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationWarning,
} from "@/components/admin/admin-mutation-toast";
import { AdminButton } from "@/components/admin/ui";

type Props = {
  /** Query string including leading `?`, or empty for all statuses. */
  exportQuery: string;
};

function safeExportErrorMessage(status: number, bodyText: string): string {
  try {
    const parsed = JSON.parse(bodyText) as { error?: unknown };
    if (typeof parsed.error === "string" && parsed.error.trim().length > 0) {
      return parsed.error.trim();
    }
  } catch {
    // Non-JSON error bodies fall through to status-based copy.
  }

  if (status === 401) {
    return "Sign in again to export newsletter subscribers.";
  }
  if (status === 403) {
    return "You are not authorized to export newsletter subscribers.";
  }
  if (status === 429) {
    return "Too many admin actions. Please wait and try again.";
  }
  if (status === 503) {
    return "Newsletter schema is not available yet.";
  }
  return "Unable to export newsletter subscribers right now.";
}

/**
 * Client export control that preserves CSV download while surfacing
 * authorization/schema failures through the shared admin toast helpers.
 */
export function NewsletterCsvExportButton({ exportQuery }: Props) {
  const [pending, setPending] = useState(false);

  async function onExport(): Promise<void> {
    if (pending) return;
    setPending(true);
    try {
      const response = await fetch(
        `/api/admin/newsletter/export.csv${exportQuery}`,
        {
          method: "GET",
          credentials: "same-origin",
        },
      );

      if (!response.ok) {
        const bodyText = await response.text();
        const message = safeExportErrorMessage(response.status, bodyText);
        if (response.status === 429) {
          notifyAdminMutationWarning(message, {
            id: "admin-newsletter-export",
          });
        } else {
          notifyAdminMutationFailure(
            {
              ok: false,
              error: message,
              code:
                response.status === 401 || response.status === 403
                  ? "UNAUTHORIZED"
                  : "INTERNAL",
            },
            { id: "admin-newsletter-export" },
          );
        }
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const filenameMatch = /filename="([^"]+)"/i.exec(disposition);
      const filename =
        filenameMatch?.[1] ??
        `newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      notifyAdminMutationFailure(
        {
          ok: false,
          error: "Unable to export newsletter subscribers right now.",
          code: "INTERNAL",
        },
        { id: "admin-newsletter-export" },
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <AdminButton
      type="button"
      variant="secondary"
      disabled={pending}
      onClick={() => {
        void onExport();
      }}
    >
      {pending ? "Exporting…" : "Export CSV"}
    </AdminButton>
  );
}
