import { z } from "zod";

/**
 * Converts empty strings to undefined so optional env placeholders
 * in local files do not fail URL/string validation.
 */
function emptyToUndefined(value: unknown): unknown {
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }
  return value;
}

const optionalNonEmptyString = z.preprocess(
  emptyToUndefined,
  z.string().min(1).optional(),
);

const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());

const optionalPort = z.preprocess(
  emptyToUndefined,
  z.coerce.number().int().positive().optional(),
);

/**
 * Application env schema: nothing is required for app boot / static routes.
 * DATABASE_URL remains optional at parse time; database helpers require it
 * only when a DB operation is invoked (fail closed).
 * Auth/SMTP/MFA/bootstrap values remain optional until those operations run.
 */
export const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).optional(),

  // Optional for startup; required by getPrismaClient() and migrate scripts
  DATABASE_URL: optionalUrl,

  // Optional isolated DB URL for RBAC seed regression tests only
  SEED_TEST_DATABASE_URL: optionalUrl,

  // Required by PostgreSQL identity integration suites (no DATABASE_URL fallback)
  INTEGRATION_TEST_DATABASE_URL: optionalUrl,

  // Optional at process boot / static routes. Required for Auth.js operations
  // via requireAuthSecret() — never substitute MFA or bootstrap secrets.
  AUTH_SECRET: optionalNonEmptyString,
  AUTH_URL: optionalUrl,
  // Optional comma-separated origins for cookie-authenticated admin catalog REST mutations
  ADMIN_CATALOG_ALLOWED_ORIGINS: optionalNonEmptyString,
  AUTH_GOOGLE_ID: optionalNonEmptyString,
  AUTH_GOOGLE_SECRET: optionalNonEmptyString,

  // Optional until Google SMTP is configured
  SMTP_HOST: optionalNonEmptyString,
  SMTP_PORT: optionalPort,
  SMTP_USER: optionalNonEmptyString,
  SMTP_PASSWORD: optionalNonEmptyString,
  EMAIL_FROM: optionalNonEmptyString,
  /**
   * Optional business inbox for new appointment-request notifications.
   * When unset, the application may fall back to EMAIL_FROM as the recipient
   * (sender remains EMAIL_FROM). Never hardcode addresses in source.
   */
  APPOINTMENT_NOTIFY_EMAIL: optionalNonEmptyString,
  /**
   * Optional business inbox for new quotation-inquiry notifications.
   * When unset, falls back to EMAIL_FROM as the recipient (sender remains EMAIL_FROM).
   */
  QUOTE_NOTIFY_EMAIL: optionalNonEmptyString,

  // Optional until staff MFA enrollment/verification runs
  STAFF_MFA_ENCRYPTION_KEY: optionalNonEmptyString,

  // Optional until operator Super Admin bootstrap runs
  BOOTSTRAP_SECRET: optionalNonEmptyString,

  // Optional until Redis is integrated
  REDIS_URL: optionalNonEmptyString,

  // Optional until Elasticsearch is integrated
  ELASTICSEARCH_URL: optionalUrl,

  // Optional media root for product originals/variants (defaults to ./media)
  MEDIA_ROOT: optionalNonEmptyString,

  /**
   * Trusted edge country detection for storefront prefs (optional).
   * off | cloudflare | vercel — never trust arbitrary client country headers.
   * When unset/off, automatic detection is disabled (Pakistan fallback in UI).
   */
  TRUSTED_PROXY_COUNTRY_MODE: optionalNonEmptyString,
  /** Optional override header name (defaults: cf-ipcountry / x-vercel-ip-country). */
  TRUSTED_PROXY_COUNTRY_HEADER: optionalNonEmptyString,
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): AppEnv {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  return result.data;
}
