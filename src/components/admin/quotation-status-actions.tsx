"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  notifyAdminMutationFailure,
  notifyAdminMutationSuccess,
  notifyAdminMutationWarning,
} from "@/components/admin/admin-mutation-toast";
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
  const [errorFromServer, setErrorFromServer] = useState(false);
  const [warning, setWarning] = useState<string | null>(
    inquiry.statusNotifyEmailStatus === "FAILED" ||
      inquiry.statusNotifyEmailStatus === "SKIPPED"
      ? "Previous customer status notification did not send successfully."
      : null,
  );
  const [warningFromToast, setWarningFromToast] = useState(false);
  const [pending, startTransition] = useTransition();

  const canRespond = inquiry.status === "PENDING";
  const canAccept = inquiry.status === "RESPONDED";
  const canReject =
    inquiry.status === "PENDING" || inquiry.status === "RESPONDED";

  function runAction(action: "respond" | "accept" | "reject") {
    setError(null);
    setErrorFromServer(false);
    setWarning(null);
    setWarningFromToast(false);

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

      const failureId = `admin-quotation-${action}`;
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: failureId });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }

      const successMessage =
        action === "respond"
          ? "Quotation response sent."
          : action === "accept"
            ? "Quotation accepted."
            : "Quotation rejected.";
      const entityId = result.data.inquiry.id;

      if (result.data.emailDeliveryWarning) {
        notifyAdminMutationWarning(result.data.emailDeliveryWarning, {
          id: `admin-quotation-${action}-email-${entityId}`,
        });
        setWarning(result.data.emailDeliveryWarning);
        setWarningFromToast(true);
      } else {
        notifyAdminMutationSuccess(successMessage, {
          id: `admin-quotation-${action}-${entityId}`,
        });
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
        <p
          className="text-destructive text-sm"
          role={errorFromServer ? undefined : "alert"}
          aria-hidden={errorFromServer ? true : undefined}
        >
          {error}
        </p>
      ) : null}
      {warning ? (
        <p
          className="border-destructive/25 bg-destructive/10 text-destructive rounded-sm border px-3 py-2 text-sm"
          role={warningFromToast ? undefined : "status"}
          aria-hidden={warningFromToast ? true : undefined}
        >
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
