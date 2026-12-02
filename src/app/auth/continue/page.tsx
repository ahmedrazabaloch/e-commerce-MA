import { redirect } from "next/navigation";
import { getPrismaClient } from "@/lib/db";
import { auth } from "@/modules/identity/auth";
import {
  buildLoginPath,
  buildStaffAccessDeniedLoginPath,
  buildStaffSessionExpiredLoginPath,
  resolvePostLoginDestination,
} from "@/modules/identity/auth-redirect";
import { setAuthToastFlash } from "@/modules/identity/auth-toast-flash";

type SearchParams = Promise<{ callbackUrl?: string }>;

/**
 * Server-verified post-authentication router.
 * Customers → storefront; staff MFA-pending → enroll/verify;
 * staff → /admin only after live admin.access authorization.
 */
export default async function AuthContinuePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const session = await auth();

  if (!session?.user?.id) {
    redirect(buildLoginPath(params.callbackUrl));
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

  if (destination.outcome === "staff_access_denied") {
    redirect(buildStaffAccessDeniedLoginPath());
  }
  if (destination.outcome === "staff_session_expired") {
    redirect(buildStaffSessionExpiredLoginPath());
  }

  // Confirm sign-in after routing. MFA-pending destinations get success toast
  // only after MFA verification (separate flash code).
  if (!destination.path.startsWith("/auth/mfa")) {
    await setAuthToastFlash("signed_in");
  }
  redirect(destination.path);
}
