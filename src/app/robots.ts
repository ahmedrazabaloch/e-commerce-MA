import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/modules/storefront/seo/site";

/**
 * Crawl guidance only — not an access-control boundary.
 *
 * Utility/auth/account pages stay crawlable so `noindex` meta can be discovered.
 * Admin API surfaces are disallowed; public `/api/media/*` remains allowed for
 * product/hero image previews. Auth.js / RBAC still protect private routes.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/api/admin/", "/api/auth/"],
      },
    ],
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
    host: SITE_ORIGIN,
  };
}
