"use client";

import { signOutAction } from "@/modules/identity/auth-actions";

type SignOutButtonProps = {
  className?: string;
  label?: string;
};

/**
 * Client form that submits the Auth.js server signOut action.
 */
export function SignOutButton({
  className,
  label = "Sign out",
}: SignOutButtonProps) {
  return (
    <form action={signOutAction}>
      <button type="submit" className={className}>
        {label}
      </button>
    </form>
  );
}
