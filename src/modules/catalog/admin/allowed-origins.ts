import { parseEnv } from "@/lib/env";

/**
 * Origins permitted for cookie-authenticated admin catalog mutations.
 * Prefer ADMIN_CATALOG_ALLOWED_ORIGINS (comma-separated); fall back to AUTH_URL.
 */
export function getAdminCatalogAllowedOrigins(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string[] {
  const parsed = parseEnv(env);
  const configured = parsed.ADMIN_CATALOG_ALLOWED_ORIGINS?.trim();
  if (configured) {
    return configured
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  }

  if (parsed.AUTH_URL) {
    try {
      return [new URL(parsed.AUTH_URL).origin];
    } catch {
      return [];
    }
  }

  return [];
}

export function isAllowedAdminCatalogOrigin(
  origin: string | null,
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): boolean {
  if (!origin) {
    return false;
  }
  const allowed = getAdminCatalogAllowedOrigins(env);
  return allowed.includes(origin);
}
