import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Montserrat } from "next/font/google";
import { ToastProvider } from "@/components/notifications/toast-provider";
import {
  INDEX_FOLLOW,
  rootMetadataBase,
} from "@/modules/storefront/seo/metadata";
import {
  SITE_DEFAULT_OG_IMAGE_PATH,
  SITE_NAME,
} from "@/modules/storefront/seo/site";
import "./globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  variable: "--font-montserrat",
  display: "swap",
});

const ROOT_DESCRIPTION =
  "Luxury fashion and home textiles by Mehmooda Aftab — prêt, formals, bridals, mini-me, and atelier craftsmanship from Karachi.";

export const metadata: Metadata = {
  metadataBase: rootMetadataBase(),
  title: {
    default: SITE_NAME,
    template: `%s · ${SITE_NAME}`,
  },
  description: ROOT_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    locale: "en_PK",
    siteName: SITE_NAME,
    title: SITE_NAME,
    description: ROOT_DESCRIPTION,
    images: [{ url: SITE_DEFAULT_OG_IMAGE_PATH, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_NAME,
    description: ROOT_DESCRIPTION,
    images: [SITE_DEFAULT_OG_IMAGE_PATH],
  },
  robots: INDEX_FOLLOW,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" className={montserrat.variable}>
      <body className="font-sans antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
