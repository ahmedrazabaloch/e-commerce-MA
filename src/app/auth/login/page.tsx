import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getPrismaClient } from "@/lib/db";
import { auth } from "@/modules/identity/auth";
import { getAuthProviderAvailability } from "@/modules/identity/auth-config";
import {
  resolvePostLoginDestination,
  sanitizeCallbackUrl,
} from "@/modules/identity/auth-redirect";

type SearchParams = Promise<{
  callbackUrl?: string;
  error?: string;
  mode?: string;
}>;

export default async function AuthLoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const callbackUrl = sanitizeCallbackUrl(params.callbackUrl);
  const session = await auth();

  if (session?.user?.id) {
    const prisma = getPrismaClient();
    const destination = await resolvePostLoginDestination(
      prisma,
      {
        userId: session.user.id,
        typ: session.typ,
        kind: session.kind,
      },
      params.callbackUrl,
    );
    redirect(destination);
  }

  const availability = getAuthProviderAvailability();
  const initialMode = params.mode === "register" ? "register" : "signin";
  // Pass Auth.js error *code* only — LoginForm maps to safe copy.
  const initialErrorCode = params.error?.trim() || null;

  return (
    <main className="min-h-screen bg-[#f4efe6] text-stone-900">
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

        {!availability.authSecretConfigured ? (
          <p
            className="mb-6 rounded-sm border border-rose-300 bg-rose-50 px-3 py-2 text-sm text-rose-900"
            role="alert"
          >
            Sign-in is temporarily unavailable on this environment. Please try
            again later.
          </p>
        ) : null}

        <div className="rounded-sm border border-stone-300/80 bg-[#faf7f1] p-5 sm:p-6">
          <LoginForm
            availability={availability}
            callbackUrl={callbackUrl}
            initialMode={initialMode}
            initialErrorCode={initialErrorCode}
          />
        </div>
      </div>
    </main>
  );
}
