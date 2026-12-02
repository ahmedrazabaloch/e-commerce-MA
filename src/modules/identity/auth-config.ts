import { parseEnv, type AppEnv } from "@/lib/env";

/**
 * Fail-closed configuration errors for Auth.js and identity providers.
 * Never substitutes AUTH_SECRET with MFA/bootstrap/session keys.
 */
export class AuthConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthConfigurationError";
  }
}

export type AuthProviderAvailability = {
  authSecretConfigured: boolean;
  googleConfigured: boolean;
  magicLinkConfigured: boolean;
};

/**
 * AUTH_SECRET is required for Auth.js session signing and Magic Link hashing.
 * Optional at process boot; required when authentication operations run.
 */
export function requireAuthSecret(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string {
  const secret = parseEnv(source).AUTH_SECRET;
  if (!secret) {
    throw new AuthConfigurationError(
      "AUTH_SECRET is required for authentication. Set AUTH_SECRET in the environment (see .env.example). Do not reuse STAFF_MFA_ENCRYPTION_KEY or BOOTSTRAP_SECRET.",
    );
  }
  return secret;
}

export function isAuthSecretConfigured(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): boolean {
  return Boolean(parseEnv(source).AUTH_SECRET);
}

export function isGoogleAuthConfigured(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): boolean {
  return getGoogleAuthCredentials(source) !== null;
}

export function getGoogleAuthCredentials(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): { clientId: string; clientSecret: string } | null {
  const env = parseEnv(source);
  if (!env.AUTH_GOOGLE_ID || !env.AUTH_GOOGLE_SECRET) {
    return null;
  }
  return {
    clientId: env.AUTH_GOOGLE_ID,
    clientSecret: env.AUTH_GOOGLE_SECRET,
  };
}

/**
 * Magic Link (Nodemailer) requires SMTP delivery settings plus AUTH_SECRET
 * for Auth.js token hashing. Matches the provider registration gates in auth.ts.
 */
export function isMagicLinkConfigured(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): boolean {
  return getMagicLinkProviderConfig(source) !== null;
}

export function hasMagicLinkSmtp(env: AppEnv): boolean {
  return Boolean(
    env.SMTP_HOST &&
    env.SMTP_PORT &&
    env.SMTP_USER &&
    env.SMTP_PASSWORD &&
    env.EMAIL_FROM,
  );
}

export function getMagicLinkProviderConfig(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
  authSecret: string;
} | null {
  const env = parseEnv(source);
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASSWORD,
    EMAIL_FROM,
    AUTH_SECRET,
  } = env;
  if (
    !SMTP_HOST ||
    !SMTP_PORT ||
    !SMTP_USER ||
    !SMTP_PASSWORD ||
    !EMAIL_FROM ||
    !AUTH_SECRET
  ) {
    return null;
  }
  return {
    host: SMTP_HOST,
    port: SMTP_PORT,
    user: SMTP_USER,
    password: SMTP_PASSWORD,
    from: EMAIL_FROM,
    authSecret: AUTH_SECRET,
  };
}

export function getAuthProviderAvailability(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): AuthProviderAvailability {
  return {
    authSecretConfigured: isAuthSecretConfigured(source),
    googleConfigured: isGoogleAuthConfigured(source),
    magicLinkConfigured: isMagicLinkConfigured(source),
  };
}

/**
 * User-facing Magic Link unavailability — no SMTP variable names or hosts.
 * Operators should check server logs / .env.example for configuration.
 */
export function magicLinkUnavailableMessage(
  _source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): string {
  void _source;
  return "We couldn't send a Magic Link right now. Please try again in a few minutes, or use another sign-in option.";
}

export function googleUnavailableMessage(): string {
  return "We couldn't complete your Google sign-in. Please try again or use email sign-in.";
}
