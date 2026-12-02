import type { ReactNode } from "react";
import { headers } from "next/headers";
import { BagDrawer } from "@/components/storefront/bag-drawer";
import { MobileNav } from "@/components/storefront/mobile-nav";
import { NewsletterPopupHost } from "@/components/storefront/newsletter/newsletter-popup-host";
import { OpeningLoader } from "@/components/storefront/opening-loader";
import { SearchDialog } from "@/components/storefront/search-dialog";
import { SiteFooter } from "@/components/storefront/site-footer";
import { SiteHeader } from "@/components/storefront/site-header";
import { StoreProvider } from "@/components/storefront/store-provider";
import { UtilityBar } from "@/components/storefront/utility-bar";
import { WishlistDrawer } from "@/components/storefront/wishlist-drawer";
import { auth } from "@/modules/identity/auth";
import { resolveStorefrontAuthViewer } from "@/modules/storefront/auth-viewer";
import {
  buildOrganizationJsonLd,
  buildWebSiteJsonLd,
} from "@/modules/storefront/seo/json-ld";
import { JsonLdScript } from "@/modules/storefront/seo/json-ld-script";
import { resolveTrustedCountryCode } from "@/modules/storefront/trusted-country";

/** Session-aware chrome must not be statically cached across users. */
export const dynamic = "force-dynamic";

export default async function StorefrontLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  const session = await auth();
  const viewer = resolveStorefrontAuthViewer(session);
  const requestHeaders = await headers();
  const detectedCountryCode = resolveTrustedCountryCode(requestHeaders);

  return (
    <StoreProvider detectedCountryCode={detectedCountryCode}>
      <OpeningLoader />
      <JsonLdScript data={buildOrganizationJsonLd()} />
      <JsonLdScript data={buildWebSiteJsonLd()} />
      <div className="bg-background text-foreground flex min-h-screen flex-col">
        <UtilityBar viewer={viewer} />
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter viewer={viewer} />
        <MobileNav viewer={viewer} />
        <SearchDialog />
        <BagDrawer />
        <WishlistDrawer />
        {/* Mounted once for storefront chrome; host no-ops until privacy copy is approved. */}
        <NewsletterPopupHost />
      </div>
    </StoreProvider>
  );
}
