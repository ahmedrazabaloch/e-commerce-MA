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
  const [errorFromServer, setErrorFromServer] = useState(false);
  const [warning, setWarning] = useState<string | null>(
    appointment.statusNotifyEmailStatus === "FAILED" ||
      appointment.statusNotifyEmailStatus === "SKIPPED"
      ? "Previous customer status notification did not send successfully."
      : null,
  );
  const [warningFromToast, setWarningFromToast] = useState(false);
  const [pending, startTransition] = useTransition();

  const canConfirmOrReject = appointment.status === "PENDING";
  const canCancel =
    appointment.status === "PENDING" || appointment.status === "CONFIRMED";

  function runAction(action: "confirm" | "reject" | "cancel") {
    setError(null);
    setErrorFromServer(false);
    setWarning(null);
    setWarningFromToast(false);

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

      const failureId = `admin-appointment-${action}`;
      if (!result.ok) {
        notifyAdminMutationFailure(result, { id: failureId });
        setError(result.error);
        setErrorFromServer(true);
        return;
      }

      const successMessage =
        action === "confirm"
          ? "Appointment confirmed."
          : action === "reject"
            ? "Appointment rejected."
            : "Appointment cancelled.";
      const entityId = result.data.appointment.id;

      if (result.data.emailDeliveryWarning) {
        notifyAdminMutationWarning(result.data.emailDeliveryWarning, {
          id: `admin-appointment-${action}-email-${entityId}`,
        });
        setWarning(result.data.emailDeliveryWarning);
        setWarningFromToast(true);
      } else {
        notifyAdminMutationSuccess(successMessage, {
          id: `admin-appointment-${action}-${entityId}`,
        });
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
