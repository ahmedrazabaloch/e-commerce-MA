import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { getPrismaClient } from "@/lib/db";
import { auth } from "@/modules/identity/auth";
import { getAuthProviderAvailability } from "@/modules/identity/auth-config";
import {
  resolvePostLoginDestination,
  sanitizeCallbackUrl,
  STAFF_ACCESS_DENIED_ERROR,
  STAFF_SESSION_EXPIRED_ERROR,
} from "@/modules/identity/auth-redirect";

type SearchParams = Promise<{
  callbackUrl?: string;
  error?: string;
  mode?: string;
}>;

function StaffAccessDeniedRecovery() {
  return (
    <main className="bg-background text-foreground min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
        <div className="mb-8 space-y-3">
          <p className="text-sm tracking-[0.2em] text-stone-500 uppercase">
            Mehmooda Aftab
          </p>
          <h1 className="font-display text-4xl tracking-tight text-stone-900">
            Admin access unavailable
          </h1>
          <p className="text-sm text-stone-600">
            Your signed-in session could not be authorized for the staff
            administration area. This may be due to incomplete MFA or missing
            staff permissions. Sign out and sign in again, or return to the
            storefront. Roles are never assigned from the browser.
          </p>
        </div>
        <div className="bg-card flex flex-col gap-3 rounded-sm border border-stone-300/80 p-5 sm:p-6">
          <SignOutButton className="bg-primary text-primary-foreground inline-flex w-full items-center justify-center rounded-sm px-3.5 py-2 text-sm" />
          <Link
            href="/"
            className="border-border text-foreground hover:bg-secondary inline-flex items-center justify-center rounded-sm border px-3.5 py-2 text-sm"
          >
            Return to storefront
          </Link>
        </div>
      </div>
    </main>
  );
}

function StaffSessionExpiredRecovery() {
  return (
    <main className="bg-background text-foreground min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
        <div className="mb-8 space-y-3">
          <p className="text-sm tracking-[0.2em] text-stone-500 uppercase">
            Mehmooda Aftab
          </p>
          <h1 className="font-display text-4xl tracking-tight text-stone-900">
            Staff session expired
          </h1>
          <p className="text-sm text-stone-600">
            Your staff administration session is no longer valid. It may have
            expired, timed out from inactivity, or been revoked. Sign out, sign
            in again, and complete MFA to continue. Roles are never assigned
            from the browser.
          </p>
        </div>
        <div className="bg-card flex flex-col gap-3 rounded-sm border border-stone-300/80 p-5 sm:p-6">
          <SignOutButton className="bg-primary text-primary-foreground inline-flex w-full items-center justify-center rounded-sm px-3.5 py-2 text-sm" />
          <Link
            href="/"
            className="border-border text-foreground hover:bg-secondary inline-flex items-center justify-center rounded-sm border px-3.5 py-2 text-sm"
          >
            Return to storefront
          </Link>
        </div>
      </div>
    </main>
  );
}

export default async function AuthLoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const callbackUrl = sanitizeCallbackUrl(params.callbackUrl);
  const session = await auth();
  const errorCode = params.error?.trim() || null;

  if (session?.user?.id) {
    if (errorCode === STAFF_SESSION_EXPIRED_ERROR) {
      return <StaffSessionExpiredRecovery />;
    }
    if (errorCode === STAFF_ACCESS_DENIED_ERROR) {
      return <StaffAccessDeniedRecovery />;
    }

    const prisma = getPrismaClient();
    const destination = await resolvePostLoginDestination(
      prisma,
      {
        userId: session.user.id,
        typ: session.typ,
        kind: session.kind,
        sid: session.sid,
      },
      params.callbackUrl,
    );

    if (destination.outcome === "redirect") {
      redirect(destination.path);
    }
    if (destination.outcome === "staff_session_expired") {
      return <StaffSessionExpiredRecovery />;
    }

    return <StaffAccessDeniedRecovery />;
  }

  const availability = getAuthProviderAvailability();
  const initialMode = params.mode === "register" ? "register" : "signin";
  // Pass Auth.js error *code* only — LoginForm maps to safe copy.
  const reservedRecoveryCodes = new Set([
    STAFF_ACCESS_DENIED_ERROR,
    STAFF_SESSION_EXPIRED_ERROR,
  ]);
  const initialErrorCode =
    errorCode && !reservedRecoveryCodes.has(errorCode) ? errorCode : null;

  return (
    <main className="bg-background text-foreground min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
        <div className="mb-8 space-y-3">
          <p className="text-sm tracking-[0.2em] text-stone-500 uppercase">
            Mehmooda Aftab
          </p>
          <h1 className="font-display text-4xl tracking-tight text-stone-900">
            {initialMode === "register" ? "Create account" : "Sign in"}
          </h1>
          <p className="text-sm text-stone-600">
            Customers use Google or Magic Link. Staff accounts continue to MFA
            after identity verification. Roles are never chosen by the client.
          </p>
        </div>

        {errorCode === STAFF_SESSION_EXPIRED_ERROR ? (
          <p
            className="mb-6 rounded-sm border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950"
            aria-hidden="true"
          >
            Your previous staff session expired. Sign in again and complete MFA
            to continue.
          </p>
        ) : null}

        {!availability.authSecretConfigured ? (
          <p
            className="mb-6 rounded-sm border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900"
            role="alert"
          >
            Sign-in is temporarily unavailable on this environment. Please try
            again later.
          </p>
        ) : null}

        <div className="bg-card rounded-sm border border-stone-300/80 p-5 sm:p-6">
          <LoginForm
            availability={availability}
            callbackUrl={callbackUrl}
            initialMode={initialMode}
            initialErrorCode={initialErrorCode}
            showSessionExpiredToast={errorCode === STAFF_SESSION_EXPIRED_ERROR}
          />
        </div>
      </div>
    </main>
  );
}
