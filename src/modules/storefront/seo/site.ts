/**
 * Single source of truth for the production site origin.
 * Do not invent alternate hosts (www / localhost) as canonicals.
 */
export const SITE_ORIGIN = "https://mehmoodaaftab.com" as const;

export const SITE_NAME = "Mehmooda Aftab" as const;

/** Default social / OG preview — Phase 8A emblem master (not the wordmark lockup). */
export const SITE_DEFAULT_OG_IMAGE_PATH = "/brand/icon-512.png" as const;

export const SITE_LOGO_PATH = "/brand/icon-512.png" as const;

/** Verified atelier contact from storefront atelier / footer copy. */
export const SITE_TELEPHONE = "+92-345-2072828" as const;

export const SITE_ADDRESS = {
  streetAddress: "7-C Lane 6, DHA Phase 6, Bukhari Commercial",
  addressLocality: "Karachi",
  addressCountry: "PK",
} as const;

export function absoluteUrl(pathname: string): string {
  if (pathname.startsWith("http://") || pathname.startsWith("https://")) {
    return pathname;
  }
  const path = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${SITE_ORIGIN}${path}`;
}
