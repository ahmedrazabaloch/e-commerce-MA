import { redirect } from "next/navigation";
import { MfaEnrollClient } from "@/app/auth/mfa/enroll/enroll-client";
import { getPrismaClient } from "@/lib/db";
import { auth } from "@/modules/identity/auth";
import {
  DEFAULT_STAFF_PATH,
  sanitizeCallbackUrl,
} from "@/modules/identity/auth-redirect";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { startStaffMfaEnrollmentFromPendingSession } from "@/modules/identity/mfa/enroll-staff-mfa";
import { StaffMfaError } from "@/modules/identity/mfa/staff-mfa";

type SearchParams = Promise<{ callbackUrl?: string }>;

export default async function AuthMfaEnrollPage({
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
  const existing = await prisma.staffMfa.findUnique({
    where: { userId: session.user.id },
    select: { verifiedAt: true },
  });

  if (existing?.verifiedAt) {
    redirect(`/auth/mfa?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  let setup: Awaited<
    ReturnType<typeof startStaffMfaEnrollmentFromPendingSession>
  >;
  try {
    setup = await startStaffMfaEnrollmentFromPendingSession(prisma, {
      typ: session.typ,
      userId: session.user.id,
      challengeId: session.challengeId,
    });
  } catch (error: unknown) {
    if (error instanceof StaffMfaError) {
      return (
        <main className="bg-background text-foreground min-h-screen">
          <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-16">
            <p className="text-sm tracking-[0.2em] text-stone-500 uppercase">
              Mehmooda Aftab
            </p>
            <h1 className="font-display text-3xl text-stone-900">
              MFA enrollment unavailable
            </h1>
            <p className="text-sm text-stone-600">{error.message}</p>
          </div>
        </main>
      );
    }
    throw error;
  }

  return (
    <main className="bg-background text-foreground min-h-screen">
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-8 px-6 py-16">
        <div className="space-y-2">
          <p className="text-sm tracking-[0.2em] text-stone-500 uppercase">
            Mehmooda Aftab
          </p>
          <h1 className="font-display text-4xl tracking-tight text-stone-900">
            Set up staff MFA
          </h1>
          <p className="text-sm text-stone-600">
            Enroll your authenticator before administrative access is granted.
            Identity is taken from your pending MFA session only.
          </p>
        </div>

        <MfaEnrollClient
          otpauthUrl={setup.otpauthUrl}
          manualEntryKey={setup.manualEntryKey}
          qrSvg={setup.qrSvg}
          resumed={setup.resumed}
          callbackUrl={callbackUrl}
        />
      </div>
    </main>
  );
}
