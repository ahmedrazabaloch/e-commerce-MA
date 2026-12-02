import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  NOINDEX_NOFOLLOW,
  buildPageMetadata,
} from "@/modules/storefront/seo/metadata";

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "Wishlist",
    description:
      "Saved pieces stored on this device. Wishlist syncing is not available yet.",
    pathname: "/wishlist",
    robots: NOINDEX_NOFOLLOW,
  }),
};

export default function WishlistLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
