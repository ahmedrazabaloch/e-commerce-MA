import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  NOINDEX_NOFOLLOW,
  buildPageMetadata,
} from "@/modules/storefront/seo/metadata";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "Shopping Bag",
    description:
      "Items saved on this device. Checkout and payment are not available yet.",
    pathname: "/bag",
    robots: NOINDEX_NOFOLLOW,
  }),
};

export default function BagLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
