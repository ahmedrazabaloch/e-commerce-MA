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
                ? "bg-admin-sidebar-active text-admin-sidebar-foreground"
                : "text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground",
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
    <div className="bg-background text-foreground min-h-screen">
      <div className="lg:grid lg:min-h-screen lg:grid-cols-[16rem_1fr]">
        <aside className="border-admin-sidebar-border/40 bg-admin-sidebar hidden border-r lg:flex lg:flex-col">
          <div className="border-admin-sidebar-border border-b px-5 py-6">
            <p className="font-display text-admin-sidebar-foreground text-2xl tracking-[0.04em]">
              Mehmooda Aftab
            </p>
            <p className="text-admin-sidebar-muted mt-1 text-xs tracking-[0.18em] uppercase">
              Admin
            </p>
          </div>
          <div className="flex flex-1 flex-col px-3 py-5">
            <NavLinks />
            <div className="border-admin-sidebar-border mt-auto border-t pt-4">
              <SignOutButton
                label="Logout"
                className="text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground w-full rounded-sm px-3 py-2 text-left text-sm tracking-wide transition-colors"
              />
            </div>
          </div>
        </aside>

        <div className="flex min-h-screen flex-col">
          <header className="border-border bg-background/95 sticky top-0 z-20 flex items-center justify-between border-b px-4 py-3 backdrop-blur lg:hidden">
            <div>
              <p className="font-display text-foreground text-xl">
                Mehmooda Aftab
              </p>
              <p className="text-muted-foreground text-[0.65rem] tracking-[0.18em] uppercase">
                Admin
              </p>
            </div>
            <button
              type="button"
              className="border-border inline-flex h-10 w-10 items-center justify-center rounded-sm border"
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
              className="border-border bg-admin-sidebar border-b px-3 py-4 lg:hidden"
            >
              <NavLinks onNavigate={() => setOpen(false)} />
              <div className="border-admin-sidebar-border mt-4 border-t pt-4">
                <SignOutButton
                  label="Logout"
                  className="text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground w-full rounded-sm px-3 py-2 text-left text-sm tracking-wide transition-colors"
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
