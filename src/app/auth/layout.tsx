import type { Metadata } from "next";
import type { ReactNode } from "react";
import { NOINDEX_NOFOLLOW } from "@/modules/storefront/seo/metadata";

export const metadata: Metadata = {
  robots: NOINDEX_NOFOLLOW,
};

export default function AuthLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
