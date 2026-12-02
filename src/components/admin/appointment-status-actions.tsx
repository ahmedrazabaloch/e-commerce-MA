"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  AdminButton,
  AdminField,
  adminInputClass,
} from "@/components/admin/ui";
import {
  cancelAppointmentRequestAdminAction,
  confirmAppointmentRequestAdminAction,
  rejectAppointmentRequestAdminAction,
} from "@/modules/storefront/appointments/admin-actions";
import type { AppointmentRequestAdminDto } from "@/modules/storefront/appointments/dto";

type Props = {
  appointment: AppointmentRequestAdminDto;
};

export function AppointmentStatusActions({ appointment }: Props) {
  const router = useRouter();
  const [adminNote, setAdminNote] = useState(appointment.adminNote ?? "");
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(
    appointment.statusNotifyEmailStatus === "FAILED" ||
      appointment.statusNotifyEmailStatus === "SKIPPED"
      ? "Previous customer status notification did not send successfully."
      : null,
  );
  const [pending, startTransition] = useTransition();

  const canConfirmOrReject = appointment.status === "PENDING";
  const canCancel =
    appointment.status === "PENDING" || appointment.status === "CONFIRMED";

  function runAction(action: "confirm" | "reject" | "cancel") {
    setError(null);
    setWarning(null);

    startTransition(async () => {
      const payload = {
        appointmentId: appointment.id,
        adminNote: adminNote.trim() || null,
      };
      const result =
        action === "confirm"
          ? await confirmAppointmentRequestAdminAction(payload)
          : action === "reject"
            ? await rejectAppointmentRequestAdminAction(payload)
            : await cancelAppointmentRequestAdminAction(payload);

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

  if (!canConfirmOrReject && !canCancel) {
    return (
      <p className="text-muted-foreground text-sm">
        No further status actions are available for {appointment.statusLabel}{" "}
        requests.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <AdminField
        label="Admin note (optional)"
        htmlFor="adminNote"
        hint="Included in the customer status email when provided. Never implies calendar booking."
      >
        <textarea
          id="adminNote"
          name="adminNote"
          rows={4}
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
        {canConfirmOrReject ? (
          <>
            <AdminButton
              type="button"
              disabled={pending}
              onClick={() => runAction("confirm")}
            >
              {pending ? "Working…" : "Confirm"}
            </AdminButton>
            <AdminButton
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => runAction("reject")}
            >
              Reject
            </AdminButton>
          </>
        ) : null}
        {canCancel ? (
          <AdminButton
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => runAction("cancel")}
          >
            Cancel appointment
          </AdminButton>
        ) : null}
      </div>
    </div>
  );
}
