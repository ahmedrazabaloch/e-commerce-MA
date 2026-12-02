"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import type { StorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import { UTILITY_LINKS } from "@/modules/storefront/navigation";

type AccountMenuProps = {
  viewer: StorefrontAuthViewer;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  linkClassName?: string;
  onNavigate?: () => void;
};

export function AccountMenu({
  viewer,
  className,
  triggerClassName = "inline-flex items-center gap-1 uppercase tracking-[0.14em] transition-colors duration-200 ease-out hover:text-stone-900 motion-reduce:transition-none",
  menuClassName = "border-border bg-background absolute right-0 z-40 mt-2 min-w-[14rem] border py-2 shadow-lg",
  linkClassName = "hover:bg-secondary block w-full px-4 py-2.5 text-left text-[0.68rem] tracking-[0.14em] text-stone-700 uppercase transition-colors duration-200 ease-out motion-reduce:transition-none",
  onNavigate,
}: AccountMenuProps) {
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!viewer.authenticated) {
    return (
      <div className={className}>
        <Link
          href={UTILITY_LINKS.login}
          className={triggerClassName}
          onClick={onNavigate}
        >
          Login / Sign Up
        </Link>
      </div>
    );
  }

  const label = viewer.displayName?.trim() || "Account";

  function closeAndNavigate() {
    setOpen(false);
    onNavigate?.();
  }

  function onTriggerKeyDown(event: ReactKeyboardEvent<HTMLButtonElement>) {
    if (
      event.key === "ArrowDown" ||
      event.key === "Enter" ||
      event.key === " "
    ) {
      event.preventDefault();
      setOpen(true);
    }
  }

  return (
    <div className={`relative ${className ?? ""}`} ref={rootRef}>
      <button
        type="button"
        className={triggerClassName}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={onTriggerKeyDown}
      >
        <span>{label}</span>
        <ChevronDown className="size-3.5 opacity-70" aria-hidden />
      </button>

      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label="Account"
          className={menuClassName}
        >
          <Link
            role="menuitem"
            href={UTILITY_LINKS.bookAppointment}
            className={linkClassName}
            onClick={closeAndNavigate}
          >
            Book Appointment
          </Link>
          <Link
            role="menuitem"
            href={UTILITY_LINKS.trackOrder}
            className={linkClassName}
            onClick={closeAndNavigate}
          >
            Track Order
          </Link>
          <Link
            role="menuitem"
            href={UTILITY_LINKS.account}
            className={linkClassName}
            onClick={closeAndNavigate}
          >
            My Account
          </Link>
          {viewer.showAdminLink ? (
            <Link
              role="menuitem"
              href={UTILITY_LINKS.admin}
              className={linkClassName}
              onClick={closeAndNavigate}
            >
              Admin
            </Link>
          ) : null}
          <div className="border-border mt-1 border-t px-2 pt-1">
            <SignOutButton
              label="Sign Out"
              className={`${linkClassName} w-full`}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
