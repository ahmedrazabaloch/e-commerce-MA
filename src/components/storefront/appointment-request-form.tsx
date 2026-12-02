"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { toast } from "@/components/notifications/toast";
import {
  APPOINTMENT_MESSAGE_MAX,
  APPOINTMENT_PURPOSE_LABELS,
  APPOINTMENT_SUCCESS_MESSAGE,
  APPOINTMENT_VISIT_PURPOSES,
  type AppointmentVisitPurposeCode,
} from "@/modules/storefront/appointments/constants";
import { submitAppointmentRequestAction } from "@/modules/storefront/appointments/actions";

type FormValues = {
  customerName: string;
  email: string;
  phone: string;
  preferredDate: string;
  preferredTimeRange: string;
  purpose: AppointmentVisitPurposeCode;
  message: string;
};

const EMPTY_VALUES: FormValues = {
  customerName: "",
  email: "",
  phone: "",
  preferredDate: "",
  preferredTimeRange: "",
  purpose: "BRIDAL",
  message: "",
};

function createIdempotencyKey(): string {
  return globalThis.crypto.randomUUID().replace(/-/g, "");
}

function minPreferredDate(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const fieldClassName =
  "border border-[var(--input)] bg-[var(--background)] px-3 py-2.5 text-sm text-[var(--foreground)] outline-none transition-[border-color] focus:border-[var(--ring)]";

const STOREFRONT_VALIDATION_SUMMARY =
  "Please review the required fields and try again.";

export function AppointmentRequestForm() {
  const formId = useId();
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [idempotencyKey, setIdempotencyKey] = useState(createIdempotencyKey);
  const [error, setError] = useState<string | null>(null);
  const [errorFromToast, setErrorFromToast] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [successFromToast, setSuccessFromToast] = useState(false);
  const [pending, startTransition] = useTransition();

  function updateField<K extends keyof FormValues>(
    key: K,
    value: FormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setErrorFromToast(false);
    setSuccess(null);
    setSuccessFromToast(false);

    const formData = new FormData(event.currentTarget);
    formData.set("idempotencyKey", idempotencyKey);
    formData.set("customerName", values.customerName);
    formData.set("email", values.email);
    formData.set("phone", values.phone);
    formData.set("preferredDate", values.preferredDate);
    formData.set("preferredTimeRange", values.preferredTimeRange);
    formData.set("purpose", values.purpose);
    formData.set("message", values.message);

    startTransition(async () => {
      const result = await submitAppointmentRequestAction(formData);
      if (!result.ok) {
        if (result.code === "RATE_LIMITED") {
          toast.warning(result.error, {
            id: "storefront-appointment-rate-limit",
          });
          setError(result.error);
        } else if (result.code === "VALIDATION") {
          toast.error(STOREFRONT_VALIDATION_SUMMARY, {
            id: "storefront-appointment-submit",
          });
          setError(STOREFRONT_VALIDATION_SUMMARY);
        } else {
          toast.error(result.error, {
            id: "storefront-appointment-submit",
          });
          setError(result.error);
        }
        setErrorFromToast(true);
        return;
      }
      const message = result.message || APPOINTMENT_SUCCESS_MESSAGE;
      toast.success(message, {
        id: `storefront-appointment-submit-${result.requestId}`,
      });
      setSuccess(message);
      setSuccessFromToast(true);
      setValues(EMPTY_VALUES);
      setIdempotencyKey(createIdempotencyKey());
    });
  }

  return (
    <form
      id={formId}
      onSubmit={onSubmit}
      className="bg-card grid max-w-2xl gap-5 border border-[var(--border)] p-6 md:p-8"
      noValidate
    >
      <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
        Submit a request only — our team confirms availability separately. This
        form never auto-confirms a booking.
      </p>

      {success ? (
        <div
          role={successFromToast ? undefined : "status"}
          aria-hidden={successFromToast ? true : undefined}
          className="border border-[var(--border)] bg-[var(--secondary)] px-4 py-3 text-sm text-[var(--foreground)]"
        >
          {success}
        </div>
      ) : null}

      {error ? (
        <div
          role={errorFromToast ? undefined : "alert"}
          aria-hidden={errorFromToast ? true : undefined}
          className="border border-[var(--destructive)]/40 bg-[var(--background)] px-4 py-3 text-sm text-[var(--destructive)]"
        >
          {error}
        </div>
      ) : null}

      <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
        Full name
        <input
          required
          name="customerName"
          autoComplete="name"
          maxLength={120}
          value={values.customerName}
          onChange={(event) => updateField("customerName", event.target.value)}
          className={fieldClassName}
        />
      </label>

      <div className="grid gap-5 md:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
          Email
          <input
            required
            type="email"
            name="email"
            autoComplete="email"
            maxLength={254}
            value={values.email}
            onChange={(event) => updateField("email", event.target.value)}
            className={fieldClassName}
          />
        </label>
        <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
          Phone number
          <input
            required
            type="tel"
            name="phone"
            autoComplete="tel"
            maxLength={40}
            value={values.phone}
            onChange={(event) => updateField("phone", event.target.value)}
            className={fieldClassName}
          />
        </label>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
          Preferred date
          <input
            required
            type="date"
            name="preferredDate"
            min={minPreferredDate()}
            value={values.preferredDate}
            onChange={(event) =>
              updateField("preferredDate", event.target.value)
            }
            className={fieldClassName}
          />
        </label>
        <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
          Preferred time range
          <input
            required
            name="preferredTimeRange"
            placeholder="e.g. 11:00 AM – 1:00 PM"
            maxLength={80}
            value={values.preferredTimeRange}
            onChange={(event) =>
              updateField("preferredTimeRange", event.target.value)
            }
            className={fieldClassName}
          />
        </label>
      </div>

      <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
        Purpose
        <select
          name="purpose"
          value={values.purpose}
          onChange={(event) =>
            updateField(
              "purpose",
              event.target.value as AppointmentVisitPurposeCode,
            )
          }
          className={fieldClassName}
        >
          {APPOINTMENT_VISIT_PURPOSES.map((purpose) => (
            <option key={purpose} value={purpose}>
              {APPOINTMENT_PURPOSE_LABELS[purpose]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-2 text-sm text-[var(--foreground)]">
        Message{" "}
        <span className="font-normal text-[var(--muted-foreground)]">
          (optional)
        </span>
        <textarea
          name="message"
          rows={4}
          maxLength={APPOINTMENT_MESSAGE_MAX}
          value={values.message}
          onChange={(event) => updateField("message", event.target.value)}
          className={`${fieldClassName} min-h-28 resize-y`}
        />
      </label>

      <button
        type="submit"
        disabled={pending}
        className="bg-primary text-primary-foreground px-5 py-3 text-xs tracking-[0.18em] uppercase disabled:opacity-60"
      >
        {pending ? "Sending request…" : "Request appointment"}
      </button>

      <p className="text-xs text-[var(--muted-foreground)]">
        You will receive an acknowledgement that your request is pending. A
        confirmed appointment time is arranged by client care — never
        automatically.
      </p>
    </form>
  );
}
