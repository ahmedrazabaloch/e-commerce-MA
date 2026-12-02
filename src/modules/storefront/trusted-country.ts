import { parseEnv } from "@/lib/env";
import {
  isValidCountryCode,
  normalizeCountryCode,
} from "@/modules/storefront/countries";

export type TrustedCountryProxyMode = "off" | "cloudflare" | "vercel";

/**
 * Resolves a visitor country only from a configured trusted edge/proxy header.
 * Never trusts arbitrary client-supplied country headers.
 * Returns null when detection is disabled or the signal is missing/invalid.
 */
export function resolveTrustedCountryCode(
  headerStore: Headers | { get(name: string): string | null },
  envSource:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string | null {
  const env = parseEnv(envSource);
  const mode = (env.TRUSTED_PROXY_COUNTRY_MODE ?? "off").toLowerCase();

  if (mode !== "cloudflare" && mode !== "vercel") {
    return null;
  }

  const configuredHeader = env.TRUSTED_PROXY_COUNTRY_HEADER?.trim();
  const headerName =
    configuredHeader && configuredHeader.length > 0
      ? configuredHeader
      : mode === "cloudflare"
        ? "cf-ipcountry"
        : "x-vercel-ip-country";

  const raw =
    headerStore.get(headerName) ?? headerStore.get(headerName.toLowerCase());
  if (!raw) return null;

  const code = raw.trim().toUpperCase();
  if (!isValidCountryCode(code)) {
    return null;
  }

  return normalizeCountryCode(code);
}
