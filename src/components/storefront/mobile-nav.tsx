"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { AccountMenu } from "@/components/storefront/account-menu";
import { useStorefront } from "@/components/storefront/store-provider";
import type { StorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import { MAIN_NAV } from "@/modules/storefront/navigation";

export function MobileNav({ viewer }: { viewer: StorefrontAuthViewer }) {
  const { mobileNavOpen, setMobileNavOpen } = useStorefront();

  if (!mobileNavOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        className="animate-in fade-in absolute inset-0 bg-stone-950/40 duration-300 ease-out motion-reduce:animate-none"
        aria-label="Close menu overlay"
        onClick={() => setMobileNavOpen(false)}
      />
      <aside className="animate-in slide-in-from-left bg-background absolute inset-y-0 left-0 flex w-[min(100%,22rem)] flex-col shadow-xl duration-300 ease-out motion-reduce:animate-none">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <p className="text-[0.7rem] tracking-[0.28em] text-stone-500 uppercase">
            Menu
          </p>
          <button
            type="button"
            aria-label="Close menu"
            className="p-2"
            onClick={() => setMobileNavOpen(false)}
          >
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-5 py-6">
          <ul className="space-y-1">
            {MAIN_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="font-display block py-3 text-2xl font-semibold text-stone-900"
                  onClick={() => setMobileNavOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-8 space-y-3 border-t border-stone-200 pt-6 text-sm text-stone-600">
            <AccountMenu
              viewer={viewer}
              triggerClassName="inline-flex items-center gap-1 text-sm tracking-[0.14em] text-stone-800 uppercase"
              menuClassName="border-border bg-background relative z-10 mt-3 w-full border py-2"
              linkClassName="hover:bg-secondary block w-full px-4 py-2.5 text-left text-sm tracking-[0.08em] text-stone-700 transition-colors duration-200 ease-out motion-reduce:transition-none"
              onNavigate={() => setMobileNavOpen(false)}
            />
          </div>
        </nav>
      </aside>
    </div>
  );
}
