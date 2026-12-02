import { redirect } from "next/navigation";
import { getPrismaClient } from "@/lib/db";
import { auth } from "@/modules/identity/auth";
import {
  buildLoginPath,
  resolvePostLoginDestination,
} from "@/modules/identity/auth-redirect";

type SearchParams = Promise<{ callbackUrl?: string }>;

/**
 * Server-verified post-authentication router.
 * Customers → storefront; staff MFA-pending → enroll/verify; staff → /admin.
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
    },
    params.callbackUrl,
  );

  redirect(destination);
}
