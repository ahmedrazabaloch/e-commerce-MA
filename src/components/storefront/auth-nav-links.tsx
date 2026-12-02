"use client";

import Link from "next/link";
import { SignOutButton } from "@/components/auth/sign-out-button";
import type { StorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import { UTILITY_LINKS } from "@/modules/storefront/navigation";

type AuthNavLinksProps = {
  viewer: StorefrontAuthViewer;
  className?: string;
  linkClassName?: string;
  onNavigate?: () => void;
  layout?: "inline" | "stack";
};

/**
 * Session-aware Login/Signup vs My Account / Admin / Sign out chrome.
 * Admin visibility is UX-only; /admin enforces MFA + RBAC independently.
 */
export function AuthNavLinks({
  viewer,
  className,
  linkClassName = "hover:text-stone-900",
  onNavigate,
  layout = "inline",
}: AuthNavLinksProps) {
  const containerClass =
    className ??
    (layout === "inline" ? "flex flex-wrap items-center gap-4" : "space-y-3");

  if (!viewer.authenticated) {
    return (
      <div className={containerClass}>
        <Link
          href={UTILITY_LINKS.login}
          className={linkClassName}
          onClick={onNavigate}
        >
          Login
        </Link>
        <Link
          href={UTILITY_LINKS.signup}
          className={linkClassName}
          onClick={onNavigate}
        >
          Signup
        </Link>
      </div>
    );
  }

  return (
    <div className={containerClass}>
      <Link
        href={UTILITY_LINKS.account}
        className={linkClassName}
        onClick={onNavigate}
      >
        My Account
      </Link>
      {viewer.showAdminLink ? (
        <Link
          href={UTILITY_LINKS.admin}
          className={linkClassName}
          onClick={onNavigate}
        >
          Admin
        </Link>
      ) : null}
      <SignOutButton className={linkClassName} />
    </div>
  );
}
