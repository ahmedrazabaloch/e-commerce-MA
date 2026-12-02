"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import {
  ADMIN_NAV_GROUPS,
  isAdminNavItemActive,
  resolveAdminNavContext,
} from "@/components/admin/nav";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { cn } from "@/lib/utils";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (el) =>
      !el.hasAttribute("disabled") &&
      el.getAttribute("aria-hidden") !== "true" &&
      el.tabIndex !== -1,
  );
}

function NavLinks({
  onNavigate,
  className,
}: {
  onNavigate?: () => void;
  className?: string;
}) {
  const pathname = usePathname();

  return (
    <nav className={cn("flex flex-col gap-5", className)} aria-label="Admin">
      {ADMIN_NAV_GROUPS.map((group) => (
        <div key={group.id} className="flex flex-col gap-1">
          {group.label ? (
            <p className="text-admin-sidebar-muted px-3 pb-1 text-[0.65rem] font-medium tracking-[0.16em] uppercase">
              {group.label}
            </p>
          ) : null}
          {group.items.map((item) => {
            const active = isAdminNavItemActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-sm border-l-2 px-3 py-2 text-sm tracking-wide transition-colors duration-200 ease-out motion-reduce:transition-none",
                  active
                    ? "border-accent bg-admin-sidebar-active text-admin-sidebar-foreground"
                    : "text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground border-transparent",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function DesktopContextBar() {
  const pathname = usePathname();
  const context = resolveAdminNavContext(pathname);

  return (
    <div className="border-border bg-background/95 sticky top-0 z-20 hidden border-b px-6 py-2.5 backdrop-blur lg:block lg:px-10">
      <p className="text-muted-foreground text-xs tracking-[0.08em]">
        {context.groupLabel ? (
          <>
            <span className="text-foreground/70">{context.groupLabel}</span>
            <span className="text-border mx-2" aria-hidden>
              /
            </span>
          </>
        ) : null}
        <span className="text-foreground font-medium tracking-normal">
          {context.itemLabel}
        </span>
      </p>
    </div>
  );
}

function MobileContextLabel() {
  const pathname = usePathname();
  const context = resolveAdminNavContext(pathname);

  return (
    <p className="text-muted-foreground mt-0.5 truncate text-[0.65rem] tracking-[0.08em]">
      {context.groupLabel ? (
        <>
          <span>{context.groupLabel}</span>
          <span className="text-border mx-1.5" aria-hidden>
            /
          </span>
        </>
      ) : null}
      <span className="text-foreground font-medium tracking-normal">
        {context.itemLabel}
      </span>
    </p>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const mobileNavId = useId();

  function closeDrawer() {
    setOpen(false);
  }

  // Close the mobile drawer cleanly when crossing into desktop (lg).
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (media.matches) {
        setOpen(false);
      }
    };
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  // Escape, body scroll lock, focus containment, and focus restore.
  useLayoutEffect(() => {
    if (!open) {
      return;
    }

    const drawerPanel = panelRef.current;
    const toggle = toggleRef.current;
    if (!drawerPanel) {
      return;
    }

    // Local non-null binding so nested handlers satisfy TypeScript narrowing.
    const panel: HTMLElement = drawerPanel;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = getFocusableElements(panel);
    const initial = focusables[0] ?? panel;
    initial.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const nodes = getFocusableElements(panel);
      if (nodes.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      const active = document.activeElement;

      if (event.shiftKey) {
        if (active === first || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
        return;
      }

      if (active === last || !panel.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      // Restore focus only while the mobile toggle remains the relevant control.
      if (!window.matchMedia("(min-width: 1024px)").matches) {
        toggle?.focus();
      }
    };
  }, [open]);

  // overflow-x-clip (not hidden): hidden forces overflow-y to compute as auto,
  // creating a sticky scrollport that scrolls the desktop context bar away.
  return (
    <div className="bg-background text-foreground min-h-screen overflow-x-clip">
      <div className="lg:grid lg:min-h-screen lg:grid-cols-[16rem_minmax(0,1fr)]">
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
                className="text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground w-full rounded-sm px-3 py-2 text-left text-sm tracking-wide transition-colors duration-200 ease-out motion-reduce:transition-none"
              />
            </div>
          </div>
        </aside>

        <div className="flex min-h-screen min-w-0 flex-col">
          <header className="border-border bg-background/95 sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-3 backdrop-blur lg:hidden">
            <div className="min-w-0">
              <p className="font-display text-foreground text-xl">
                Mehmooda Aftab
              </p>
              <p className="text-muted-foreground text-[0.65rem] tracking-[0.18em] uppercase">
                Admin
              </p>
              <MobileContextLabel />
            </div>
            <button
              ref={toggleRef}
              type="button"
              className="border-border text-foreground hover:bg-secondary inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border"
              aria-expanded={open}
              aria-controls={mobileNavId}
              aria-haspopup="dialog"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              <span className="sr-only">
                {open ? "Close navigation" : "Open navigation"}
              </span>
            </button>
          </header>

          {open ? (
            <div className="lg:hidden">
              <button
                type="button"
                className="bg-foreground/40 fixed inset-0 z-40 cursor-default border-0"
                aria-label="Close navigation"
                onClick={closeDrawer}
              />
              <div
                ref={panelRef}
                id={mobileNavId}
                role="dialog"
                aria-modal="true"
                aria-label="Admin navigation"
                tabIndex={-1}
                className="border-admin-sidebar-border/40 bg-admin-sidebar fixed inset-y-0 left-0 z-50 flex w-[min(16rem,88vw)] max-w-full flex-col border-r shadow-lg outline-none"
              >
                <div className="border-admin-sidebar-border flex items-start justify-between gap-3 border-b px-5 py-5">
                  <div className="min-w-0">
                    <p className="font-display text-admin-sidebar-foreground text-2xl tracking-[0.04em]">
                      Mehmooda Aftab
                    </p>
                    <p className="text-admin-sidebar-muted mt-1 text-xs tracking-[0.18em] uppercase">
                      Admin
                    </p>
                  </div>
                  <button
                    type="button"
                    className="border-admin-sidebar-border text-admin-sidebar-foreground hover:bg-admin-sidebar-hover inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border"
                    onClick={closeDrawer}
                  >
                    <X className="h-5 w-5" />
                    <span className="sr-only">Close navigation</span>
                  </button>
                </div>
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-5">
                  <NavLinks onNavigate={closeDrawer} />
                  <div className="border-admin-sidebar-border mt-auto border-t pt-4">
                    <SignOutButton
                      label="Logout"
                      className="text-admin-sidebar-muted hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground w-full rounded-sm px-3 py-2 text-left text-sm tracking-wide transition-colors duration-200 ease-out motion-reduce:transition-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          <DesktopContextBar />

          <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
