"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AdminButton,
  AdminField,
  adminInputClass,
} from "@/components/admin/ui";
import {
  acceptQuotationInquiryAdminAction,
  rejectQuotationInquiryAdminAction,
  respondQuotationInquiryAdminAction,
} from "@/modules/storefront/quotations/admin-actions";
import type { QuotationInquiryAdminDto } from "@/modules/storefront/quotations/dto";

type Props = {
  inquiry: QuotationInquiryAdminDto;
};

export function QuotationStatusActions({ inquiry }: Props) {
  const router = useRouter();
  const [adminNote, setAdminNote] = useState(inquiry.adminNote ?? "");
  const [adminResponse, setAdminResponse] = useState(
    inquiry.adminResponse ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(
    inquiry.statusNotifyEmailStatus === "FAILED" ||
      inquiry.statusNotifyEmailStatus === "SKIPPED"
      ? "Previous customer status notification did not send successfully."
      : null,
  );
  const [pending, startTransition] = useTransition();

  const canRespond = inquiry.status === "PENDING";
  const canAccept = inquiry.status === "RESPONDED";
  const canReject =
    inquiry.status === "PENDING" || inquiry.status === "RESPONDED";

  function runAction(action: "respond" | "accept" | "reject") {
    setError(null);
    setWarning(null);

    startTransition(async () => {
      const note = adminNote.trim() || null;
      const response = adminResponse.trim();

      const result =
        action === "respond"
          ? await respondQuotationInquiryAdminAction({
              inquiryId: inquiry.id,
              adminResponse: response,
              adminNote: note,
            })
          : action === "accept"
            ? await acceptQuotationInquiryAdminAction({
                inquiryId: inquiry.id,
                adminNote: note,
                adminResponse: response || null,
              })
            : await rejectQuotationInquiryAdminAction({
                inquiryId: inquiry.id,
                adminNote: note,
                adminResponse: response || null,
              });

      if (!result.ok) {
        setError(result.error);
        return;
      }

      if (result.data.emailDeliveryWarning) {
        setWarning(result.data.emailDeliveryWarning);
      }
      router.refresh();
    });
  }

  if (!canRespond && !canAccept && !canReject) {
    return (
      <p className="text-muted-foreground text-sm">
        No further status actions are available for {inquiry.statusLabel}{" "}
        inquiries.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <AdminField
        label="Customer-visible response"
        htmlFor="adminResponse"
        hint="Required when responding. Included in the customer status email. Never implies purchase or checkout."
      >
        <textarea
          id="adminResponse"
          name="adminResponse"
          rows={4}
          maxLength={4000}
          value={adminResponse}
          onChange={(event) => setAdminResponse(event.target.value)}
          className={adminInputClass}
        />
      </AdminField>

      <AdminField
        label="Internal admin note (optional)"
        htmlFor="adminNote"
        hint="Staff-only. Not shown to the customer."
      >
        <textarea
          id="adminNote"
          name="adminNote"
          rows={3}
          maxLength={2000}
          value={adminNote}
          onChange={(event) => setAdminNote(event.target.value)}
          className={adminInputClass}
        />
      </AdminField>

      {error ? (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : null}
      {warning ? (
        <p role="status" className="text-sm text-amber-800">
          {warning}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {canRespond ? (
          <AdminButton
            type="button"
            disabled={pending}
            onClick={() => runAction("respond")}
          >
            {pending ? "Working…" : "Respond"}
          </AdminButton>
        ) : null}
        {canAccept ? (
          <AdminButton
            type="button"
            disabled={pending}
            onClick={() => runAction("accept")}
          >
            Accept
          </AdminButton>
        ) : null}
        {canReject ? (
          <AdminButton
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => runAction("reject")}
          >
            Reject
          </AdminButton>
        ) : null}
      </div>
    </div>
  );
}
