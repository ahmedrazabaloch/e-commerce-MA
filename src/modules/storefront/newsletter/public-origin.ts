import { parseEnv } from "@/lib/env";
import { SITE_ORIGIN } from "@/modules/storefront/seo/site";

/**
 * Absolute origin for newsletter email links.
 * Prefers AUTH_URL when configured (local/staging), otherwise production SITE_ORIGIN.
 * Never invents alternate hosts.
 */
export function resolveNewsletterPublicOrigin(
  envSource:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string {
  const env = parseEnv(envSource);
  const authUrl = env.AUTH_URL?.trim();
  if (authUrl) {
    return authUrl.replace(/\/$/, "");
  }
  return SITE_ORIGIN;
}

export function buildNewsletterUnsubscribeUrl(
  rawToken: string,
  envSource:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string {
  const origin = resolveNewsletterPublicOrigin(envSource);
  const params = new URLSearchParams({ token: rawToken });
  return `${origin}/newsletter/unsubscribe?${params.toString()}`;
}
