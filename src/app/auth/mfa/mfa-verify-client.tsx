"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "@/components/notifications/toast";
import { completeStaffMfaAction } from "@/modules/identity/mfa/complete-staff-mfa-action";

const inputClass =
  "rounded-sm border border-stone-400/70 bg-white px-3 py-2.5 text-sm outline-none focus:border-stone-700 disabled:cursor-not-allowed disabled:bg-stone-100";

/**
 * Staff MFA login verification form.
 * Expected failures: global toast + inline field feedback.
 * Successful verification returns an explicit redirectTo; flash cookie carries success toast.
 */
export function MfaVerifyClient({ callbackUrl }: { callbackUrl: string }) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(formData: FormData): void {
    const totpRaw = formData.get("totpCode");
    const backupRaw = formData.get("backupCode");
    setErrorMessage(null);

    startTransition(async () => {
      const result = await completeStaffMfaAction({
        totpCode: typeof totpRaw === "string" ? totpRaw : undefined,
        backupCode: typeof backupRaw === "string" ? backupRaw : undefined,
        callbackUrl,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        if (result.code === "RATE_LIMITED") {
          toast.warning(result.error, { id: "auth-mfa-rate-limit" });
        } else {
          toast.error(result.error, { id: "auth-mfa-verify" });
        }
        return;
      }

      window.location.assign(result.redirectTo);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <form className="flex flex-col gap-4" action={onSubmit}>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-stone-800">
          Authenticator code
          <input
            className={inputClass}
            type="text"
            name="totpCode"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-invalid={errorMessage ? true : undefined}
            aria-describedby={errorMessage ? "mfa-verify-error" : undefined}
            disabled={pending}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-stone-800">
          Backup code
          <input
            className={inputClass}
            type="text"
            name="backupCode"
            autoComplete="off"
            disabled={pending}
          />
        </label>
        {errorMessage ? (
          <p id="mfa-verify-error" className="text-sm text-rose-800">
            {errorMessage}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="rounded-sm bg-stone-900 px-4 py-2.5 text-sm font-medium text-stone-50 hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-400"
        >
          {pending ? "Verifying…" : "Verify MFA"}
        </button>
      </form>

      <p className="text-sm text-stone-500">
        First-time setup?{" "}
        <Link
          className="underline underline-offset-2"
          href={`/auth/mfa/enroll?callbackUrl=${encodeURIComponent(callbackUrl)}`}
        >
          Enroll authenticator
        </Link>
      </p>
    </div>
  );
}
