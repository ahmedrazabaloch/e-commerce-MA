import Link from "next/link";
import { redirect } from "next/navigation";
import { getPrismaClient } from "@/lib/db";
import { auth } from "@/modules/identity/auth";
import {
  DEFAULT_STAFF_PATH,
  sanitizeCallbackUrl,
} from "@/modules/identity/auth-redirect";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { completeStaffMfaAction } from "@/modules/identity/mfa/complete-staff-mfa-action";

type SearchParams = Promise<{ callbackUrl?: string }>;

export default async function AuthMfaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const callbackUrl = sanitizeCallbackUrl(
    params.callbackUrl,
    DEFAULT_STAFF_PATH,
  );
  const session = await auth();

  if (
    !session ||
    session.typ !== MFA_PENDING_TYP ||
    !session.user?.id ||
    !session.challengeId
  ) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  const prisma = getPrismaClient();
  const mfa = await prisma.staffMfa.findUnique({
    where: { userId: session.user.id },
    select: { verifiedAt: true },
  });

  if (!mfa || mfa.verifiedAt === null) {
    redirect(`/auth/mfa/enroll?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  async function submitMfa(formData: FormData): Promise<void> {
    "use server";

    const totpRaw = formData.get("totpCode");
    const backupRaw = formData.get("backupCode");

    await completeStaffMfaAction({
      totpCode: typeof totpRaw === "string" ? totpRaw : undefined,
      backupCode: typeof backupRaw === "string" ? backupRaw : undefined,
      callbackUrl,
    });
  }

  return (
    <main className="bg-background text-foreground min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-8 px-6 py-16">
        <div className="space-y-2">
          <p className="text-sm tracking-[0.2em] text-stone-500 uppercase">
            Mehmooda Aftab
          </p>
          <h1 className="font-display text-4xl tracking-tight text-stone-900">
            Staff MFA
          </h1>
          <p className="text-sm text-stone-600">
            Enter your authenticator code or a single-use backup code. This
            challenge does not grant admin access until verification succeeds.
            Identity is taken from your pending MFA session, not from the form.
          </p>
        </div>

        <form className="flex flex-col gap-4" action={submitMfa}>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-stone-800">
            Authenticator code
            <input
              className="rounded-sm border border-stone-400/70 bg-white px-3 py-2.5 text-sm outline-none focus:border-stone-700"
              type="text"
              name="totpCode"
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-stone-800">
            Backup code
            <input
              className="rounded-sm border border-stone-400/70 bg-white px-3 py-2.5 text-sm outline-none focus:border-stone-700"
              type="text"
              name="backupCode"
              autoComplete="off"
            />
          </label>
          <button
            type="submit"
            className="rounded-sm bg-stone-900 px-4 py-2.5 text-sm font-medium text-stone-50 hover:bg-stone-800"
          >
            Verify MFA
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
    </main>
  );
}
