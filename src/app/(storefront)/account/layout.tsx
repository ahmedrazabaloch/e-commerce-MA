import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  NOINDEX_NOFOLLOW,
  buildPageMetadata,
} from "@/modules/storefront/seo/metadata";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "Account",
    description: "Your Mehmooda Aftab account.",
    pathname: "/account",
    robots: NOINDEX_NOFOLLOW,
  }),
};

export default function AccountLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
