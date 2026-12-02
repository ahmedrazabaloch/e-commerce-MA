import { parseEnv } from "@/lib/env";

/**
 * Newsletter client-IP resolution for rate limiting.
 *
 * Reuses the project's established edge trust signal (`TRUSTED_PROXY_COUNTRY_MODE`):
 * - `cloudflare` → trust `cf-connecting-ip` only (set by Cloudflare, not the browser)
 * - `vercel` → trust `x-real-ip`, else first hop of platform `x-forwarded-for`
 * - `off` / unset → return null (do **not** trust arbitrary client XFF / X-Real-IP)
 *
 * When null, subscribe still enforces the per-email rate limit (limits are not weakened).
 * Infrastructure requirement: place the app behind Cloudflare or Vercel (or equivalent)
 * and set TRUSTED_PROXY_COUNTRY_MODE accordingly before relying on IP buckets.
 */
export function resolveNewsletterTrustedClientIp(
  headerStore: Headers | { get(name: string): string | null },
  envSource:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string | null {
  const env = parseEnv(envSource);
  const mode = (env.TRUSTED_PROXY_COUNTRY_MODE ?? "off").toLowerCase();

  if (mode === "cloudflare") {
    return sanitizeIp(headerStore.get("cf-connecting-ip"));
  }

  if (mode === "vercel") {
    const realIp = sanitizeIp(headerStore.get("x-real-ip"));
    if (realIp) return realIp;
    const forwarded = headerStore.get("x-forwarded-for");
    if (!forwarded) return null;
    const first = forwarded.split(",")[0]?.trim() ?? "";
    return sanitizeIp(first);
  }

  return null;
}

function sanitizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .replace(/[^\w.:-]/g, "")
    .slice(0, 64);
  return cleaned.length > 0 ? cleaned : null;
}
