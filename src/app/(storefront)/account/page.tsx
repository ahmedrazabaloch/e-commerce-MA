import Link from "next/link";
import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ContentPage } from "@/components/storefront/content-page";
import { getPrismaClient } from "@/lib/db";
import { auth } from "@/modules/identity/auth";
import {
  buildLoginPath,
  resolvePostLoginDestination,
} from "@/modules/identity/auth-redirect";
import { MFA_PENDING_TYP } from "@/modules/identity/constants";
import { UTILITY_LINKS } from "@/modules/storefront/navigation";

/**
 * Minimal signed-in hub — existing customer routes only.
 * Does not invent order history or dashboard metrics.
 */
export default async function AccountPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect(buildLoginPath(UTILITY_LINKS.account));
  }

  // Staff still completing MFA should not linger on the customer account page.
  if (session.typ === MFA_PENDING_TYP) {
    const prisma = getPrismaClient();
    const destination = await resolvePostLoginDestination(
      prisma,
      {
        userId: session.user.id,
        typ: session.typ,
        kind: session.kind,
        sid: session.sid,
      },
      UTILITY_LINKS.account,
    );
    if (destination.outcome === "redirect") {
      redirect(destination.path);
    }
    redirect("/");
  }

  const showAdminLink = session.kind === "STAFF" && session.typ === "session";

  return (
    <ContentPage
      eyebrow="Account"
      title="My Account"
      description="Signed in. Manage browsing preferences on this device, or continue to wishlist, bag, and order tracking."
    >
      <ul className="mt-10 max-w-md space-y-3 text-sm text-stone-800">
        <li>
          <Link
            href={UTILITY_LINKS.wishlist}
            className="underline-offset-4 hover:underline"
          >
            Wishlist
          </Link>
        </li>
        <li>
          <Link
            href={UTILITY_LINKS.bag}
            className="underline-offset-4 hover:underline"
          >
            Shopping bag
          </Link>
        </li>
        <li>
          <Link
            href={UTILITY_LINKS.trackOrder}
            className="underline-offset-4 hover:underline"
          >
            Track order
          </Link>
        </li>
        {showAdminLink ? (
          <li>
            <Link
              href={UTILITY_LINKS.admin}
              className="underline-offset-4 hover:underline"
            >
              Admin
            </Link>
            <span className="mt-1 block text-xs text-stone-500">
              Admin access is verified separately on each request.
            </span>
          </li>
        ) : null}
      </ul>
      <div className="mt-10">
        <SignOutButton className="rounded-sm border border-stone-400 bg-white px-4 py-2 text-sm font-medium text-stone-900 hover:bg-stone-100" />
      </div>
    </ContentPage>
  );
}
