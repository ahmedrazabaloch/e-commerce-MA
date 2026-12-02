import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Access restricted",
  robots: { index: false, follow: false },
};

/**
 * Case B — section permission denied while admin shell access remains valid.
 * Does not disclose internal permission keys.
 */
export default function AdminAccessRestrictedPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-16 sm:px-6">
      <div className="space-y-3">
        <p className="text-muted-foreground text-sm tracking-[0.18em] uppercase">
          Administration
        </p>
        <h1 className="font-display text-foreground text-3xl tracking-tight">
          Access restricted
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed">
          Your account is signed in to the administration area, but it does not
          have access to this section. If you need this area, ask a Super Admin
          to review your staff permissions. Roles are never assigned from the
          browser.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link
          href="/admin"
          className="bg-primary text-primary-foreground inline-flex items-center justify-center rounded-sm px-3.5 py-2 text-sm"
        >
          Return to admin dashboard
        </Link>
        <Link
          href="/"
          className="border-border text-foreground hover:bg-secondary inline-flex items-center justify-center rounded-sm border px-3.5 py-2 text-sm"
        >
          Return to storefront
        </Link>
      </div>
    </div>
  );
}
