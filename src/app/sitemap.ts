import type { MetadataRoute } from "next";
import { getPrismaClient } from "@/lib/db";
import { buildStorefrontSitemapEntries } from "@/modules/storefront/seo/sitemap-entries";

/**
 * Always resolve against the live published catalog.
 * Database failures propagate — do not emit a silently incomplete product set.
 */
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const prisma = getPrismaClient();
  const entries = await buildStorefrontSitemapEntries(prisma);

  return entries.map((entry) => ({
    url: entry.url,
    lastModified: entry.lastModified,
  }));
}
