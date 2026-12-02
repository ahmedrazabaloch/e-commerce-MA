"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { AuthNavLinks } from "@/components/storefront/auth-nav-links";
import { useStorefront } from "@/components/storefront/store-provider";
import type { StorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import { MAIN_NAV, UTILITY_LINKS } from "@/modules/storefront/navigation";

export function MobileNav({ viewer }: { viewer: StorefrontAuthViewer }) {
  const { mobileNavOpen, setMobileNavOpen } = useStorefront();

  if (!mobileNavOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        className="absolute inset-0 bg-stone-950/40"
        aria-label="Close menu overlay"
        onClick={() => setMobileNavOpen(false)}
      />
      <aside className="animate-in slide-in-from-left absolute inset-y-0 left-0 flex w-[min(100%,22rem)] flex-col bg-[#f7f3ec] shadow-xl duration-300">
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
                  className="font-display block py-3 text-2xl text-stone-900"
                  onClick={() => setMobileNavOpen(false)}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-8 space-y-3 border-t border-stone-200 pt-6 text-sm text-stone-600">
            <Link
              href={UTILITY_LINKS.bookAppointment}
              onClick={() => setMobileNavOpen(false)}
              className="block"
            >
              Book appointment
            </Link>
            <Link
              href={UTILITY_LINKS.trackOrder}
              onClick={() => setMobileNavOpen(false)}
              className="block"
            >
              Track order
            </Link>
            <AuthNavLinks
              viewer={viewer}
              layout="stack"
              linkClassName="block hover:text-stone-900"
              onNavigate={() => setMobileNavOpen(false)}
            />
          </div>
        </nav>
      </aside>
    </div>
  );
}
