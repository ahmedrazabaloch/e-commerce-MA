"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { ADMIN_NAV } from "@/components/admin/nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { cn } from "@/lib/utils";

function NavLinks({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav className={cn("flex flex-col gap-1", className)} aria-label="Admin">
      {ADMIN_NAV.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-sm px-3 py-2 text-sm tracking-wide transition-colors",
              active
                ? "bg-stone-800 text-stone-50"
                : "text-stone-300 hover:bg-stone-800/60 hover:text-stone-50",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f4efe6] text-stone-900">
      <div className="lg:grid lg:min-h-screen lg:grid-cols-[16rem_1fr]">
        <aside className="hidden border-r border-stone-800/20 bg-[#1c1917] lg:flex lg:flex-col">
          <div className="border-b border-stone-700/50 px-5 py-6">
            <p className="font-display text-2xl tracking-[0.04em] text-stone-50">
              Mehmooda Aftab
            </p>
            <p className="mt-1 text-xs tracking-[0.18em] text-stone-400 uppercase">
              Catalog Admin
            </p>
          </div>
          <div className="flex flex-1 flex-col px-3 py-5">
            <NavLinks />
            <div className="mt-auto border-t border-stone-700/50 pt-4">
              <SignOutButton
                label="Logout"
                className="w-full rounded-sm px-3 py-2 text-left text-sm tracking-wide text-stone-300 transition-colors hover:bg-stone-800/60 hover:text-stone-50"
              />
            </div>
          </div>
        </aside>

        <div className="flex min-h-screen flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-stone-300/70 bg-[#f4efe6]/95 px-4 py-3 backdrop-blur lg:hidden">
            <div>
              <p className="font-display text-xl text-stone-900">
                Mehmooda Aftab
              </p>
              <p className="text-[0.65rem] tracking-[0.18em] text-stone-500 uppercase">
                Catalog Admin
              </p>
            </div>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-stone-400/60"
              aria-expanded={open}
              aria-controls="admin-mobile-nav"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              <span className="sr-only">Toggle navigation</span>
            </button>
          </header>

          {open ? (
            <div
              id="admin-mobile-nav"
              className="border-b border-stone-300 bg-[#1c1917] px-3 py-4 lg:hidden"
            >
              <NavLinks onNavigate={() => setOpen(false)} />
              <div className="mt-4 border-t border-stone-700/50 pt-4">
                <SignOutButton
                  label="Logout"
                  className="w-full rounded-sm px-3 py-2 text-left text-sm tracking-wide text-stone-300 transition-colors hover:bg-stone-800/60 hover:text-stone-50"
                />
              </div>
            </div>
          ) : null}

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-10">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
