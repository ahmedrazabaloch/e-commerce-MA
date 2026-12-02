"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/components/notifications/toast";
import { confirmStaffMfaEnrollmentAction } from "@/modules/identity/mfa/enroll-staff-mfa-action";

export interface EnrollmentSetupProps {
  otpauthUrl: string;
  manualEntryKey: string;
  qrSvg: string;
  resumed: boolean;
}

type Phase = "setup" | "backup";

export function MfaEnrollClient({
  otpauthUrl,
  manualEntryKey,
  qrSvg,
  resumed,
  callbackUrl = "/admin",
}: EnrollmentSetupProps & { callbackUrl?: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("setup");
  const [error, setError] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [savedConfirmed, setSavedConfirmed] = useState(false);
  const [pending, setPending] = useState(false);

  const continueHref =
    callbackUrl === "/admin" || callbackUrl.startsWith("/admin")
      ? callbackUrl
      : "/admin";

  async function onConfirmTotp(formData: FormData): Promise<void> {
    const totpCode = formData.get("totpCode");
    setError(null);
    setPending(true);
    try {
      const result = await confirmStaffMfaEnrollmentAction({
        totpCode: typeof totpCode === "string" ? totpCode : undefined,
      });
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error, { id: "auth-mfa-enroll" });
        return;
      }
      setBackupCodes(result.backupCodes);
      setPhase("backup");
      toast.success("MFA activated. Save your backup codes now.", {
        id: "auth-mfa-enroll-success",
      });
    } finally {
      setPending(false);
    }
  }

  if (phase === "backup") {
    return (
      <div className="flex flex-col gap-6">
        <div className="space-y-2">
          <h2 className="font-display text-2xl text-stone-900">
            Save your backup codes
          </h2>
          <p className="text-sm text-stone-600">
            These single-use codes are shown once. Store them offline. They
            cannot be retrieved again from this page.
          </p>
        </div>

        <ul className="grid grid-cols-1 gap-2 border border-stone-300 bg-stone-50 p-4 font-mono text-sm text-stone-900 sm:grid-cols-2">
          {backupCodes.map((code) => (
            <li key={code}>{code}</li>
          ))}
        </ul>

        <label className="flex items-start gap-3 text-sm text-stone-700">
          <input
            className="mt-1"
            type="checkbox"
            checked={savedConfirmed}
            onChange={(event) => setSavedConfirmed(event.target.checked)}
          />
          <span>
            I have saved these backup codes in a secure place and understand
            they will not be shown again.
          </span>
        </label>

        <button
          type="button"
          className="bg-stone-900 px-4 py-2 text-sm text-white disabled:cursor-not-allowed disabled:bg-stone-400"
          disabled={!savedConfirmed}
          onClick={() => router.replace(continueHref)}
        >
          Continue to admin
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {resumed ? (
        <p className="border border-stone-300 bg-stone-50 px-3 py-2 text-sm text-stone-700">
          Resuming an unfinished enrollment. Scan the same authenticator setup
          or enter the manual key below.
        </p>
      ) : null}

      <ol className="list-decimal space-y-2 pl-5 text-sm text-stone-600">
        <li>Open your authenticator app.</li>
        <li>Scan the QR code or enter the manual key.</li>
        <li>Enter the 6-digit code to confirm possession.</li>
      </ol>

      <div
        className="mx-auto w-[220px] border border-stone-300 bg-white p-2 [&_svg]:h-full [&_svg]:w-full"
        // Trusted SVG generated server-side from the otpauth URI only.
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />

      <div className="space-y-1 text-sm">
        <p className="text-stone-500">Manual authenticator key</p>
        <p className="border border-stone-300 bg-stone-50 px-3 py-2 font-mono break-all text-stone-900">
          {manualEntryKey}
        </p>
        <p className="text-xs break-all text-stone-500">{otpauthUrl}</p>
      </div>

      <form className="flex flex-col gap-4" action={onConfirmTotp}>
        <label className="flex flex-col gap-1 text-sm text-stone-700">
          Authenticator code
          <input
            className="border border-stone-300 px-3 py-2"
            type="text"
            name="totpCode"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "mfa-enroll-error" : undefined}
            disabled={pending}
          />
        </label>
        {error ? (
          <p id="mfa-enroll-error" className="text-sm text-red-800">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          className="bg-stone-900 px-4 py-2 text-sm text-white disabled:bg-stone-400"
          disabled={pending}
        >
          {pending ? "Verifying…" : "Confirm and activate MFA"}
        </button>
      </form>
    </div>
  );
}
