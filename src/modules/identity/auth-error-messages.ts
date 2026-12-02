import type { AuthProviderAvailability } from "@/modules/identity/auth-config";

export type AuthUiErrorKind =
  | "google"
  | "magic_link"
  | "credentials"
  | "access_denied"
  | "account_linked"
  | "configuration"
  | "generic";

export type AuthUiError = {
  kind: AuthUiErrorKind;
  message: string;
};

export const GOOGLE_SIGNIN_FAILED_MESSAGE =
  "We couldn't complete your Google sign-in. Please try again or use email sign-in.";

export const MAGIC_LINK_FAILED_MESSAGE =
  "We couldn't send a Magic Link right now. Please try again in a few minutes, or use another sign-in option.";

export const MAGIC_LINK_INVALID_MESSAGE =
  "That Magic Link is invalid or has expired. Request a new one from the sign-in page.";

export const CREDENTIALS_FAILED_MESSAGE =
  "Invalid email or password. Please try again.";

export const ACCESS_DENIED_MESSAGE =
  "Sign-in was denied for this account. Please try a different method.";

export const ACCOUNT_NOT_LINKED_MESSAGE =
  "This email is already linked to another sign-in method. Use that method to continue.";

export const AUTH_UNAVAILABLE_MESSAGE =
  "Sign-in is temporarily unavailable. Please try again shortly, or use another available method.";

export const GENERIC_SIGNIN_FAILED_MESSAGE =
  "Unable to complete sign-in. Please try again.";

/**
 * Maps Auth.js `?error=` codes and Server Action failure codes to safe UI copy.
 * Never echoes raw OAuth bodies, stack traces, or secrets.
 */
export function mapAuthErrorForUi(
  code: string | null | undefined,
  availability: Pick<
    AuthProviderAvailability,
    "authSecretConfigured" | "googleConfigured" | "magicLinkConfigured"
  >,
): AuthUiError | null {
  if (!code) {
    return null;
  }

  const normalized = code.trim();
  if (!normalized) {
    return null;
  }

  switch (normalized) {
    case "Configuration": {
      if (!availability.authSecretConfigured) {
        return {
          kind: "configuration",
          message: AUTH_UNAVAILABLE_MESSAGE,
        };
      }
      if (availability.googleConfigured) {
        return {
          kind: "google",
          message: GOOGLE_SIGNIN_FAILED_MESSAGE,
        };
      }
      return {
        kind: "configuration",
        message: AUTH_UNAVAILABLE_MESSAGE,
      };
    }
    case "OAuthCallback":
    case "OAuthCallbackError":
    case "Callback":
    case "CallbackRouteError":
    case "OAuthSignin":
    case "OAuthCreateAccount": {
      return {
        kind: "google",
        message: GOOGLE_SIGNIN_FAILED_MESSAGE,
      };
    }
    case "AccessDenied":
      return { kind: "access_denied", message: ACCESS_DENIED_MESSAGE };
    case "OAuthAccountNotLinked":
      return { kind: "account_linked", message: ACCOUNT_NOT_LINKED_MESSAGE };
    case "Verification":
      return { kind: "magic_link", message: MAGIC_LINK_INVALID_MESSAGE };
    case "CredentialsSignin":
      return { kind: "credentials", message: CREDENTIALS_FAILED_MESSAGE };
    case "EmailSignin":
    case "EmailCreateAccount":
      return { kind: "magic_link", message: MAGIC_LINK_FAILED_MESSAGE };
    default:
      return { kind: "generic", message: GENERIC_SIGNIN_FAILED_MESSAGE };
  }
}

/** User-facing Magic Link config failure — no SMTP host/user details. */
export function userFacingMagicLinkConfigMessage(): string {
  return MAGIC_LINK_FAILED_MESSAGE;
}

/**
 * Redacts credential-like values from diagnostic log strings.
 * Safe for development server logs only — never for UI.
 */
export function redactAuthLogMessage(message: string): string {
  return message
    .replace(
      /(client_secret|clientSecret|authorization[_-]?code|refresh_token|access_token|id_token|AUTH_SECRET|SMTP_PASSWORD|AUTH_GOOGLE_SECRET|(?:__Secure-)?authjs\.session-token(?:\.\d+)?)\s*[:=]\s*["']?[^\s"',;}]+/gi,
      "$1=[REDACTED]",
    )
    .replace(
      /([?&](?:code|client_secret|access_token|refresh_token|id_token)=)[^&\s]+/gi,
      "$1[REDACTED]",
    )
    .replace(/\beyJ[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_.-]*)+/g, "[REDACTED_TOKEN]");
}

function serializeAuthLogValue(entry: unknown): string {
  if (entry instanceof Error) {
    return `${entry.name || "Error"}: ${entry.message}`;
  }
  if (
    entry &&
    typeof entry === "object" &&
    "message" in entry &&
    typeof (entry as { message: unknown }).message === "string"
  ) {
    const name =
      "name" in entry &&
      typeof (entry as { name: unknown }).name === "string"
        ? (entry as { name: string }).name
        : "Error";
    return `${name}: ${(entry as { message: string }).message}`;
  }
  if (typeof entry === "string") {
    return entry;
  }
  try {
    return JSON.stringify(entry);
  } catch {
    return "[unserializable]";
  }
}

/**
 * Formats Auth.js v5 logger.error(errorOrCode, ...messages) cleanly:
 * - Unwraps Error / AuthError type and underlying `cause.err` (omitted by String(err)).
 * - Redacts secrets, OAuth codes, and compact JWT/JWE strings.
 * - Routes expected unverifiable client-cookie JWTSessionError failures (other
 *   than MissingSecret) to `warn` so Next.js RSC does not pop up an error overlay.
 */
export function formatAuthLoggerEntry(
  codeOrError: unknown,
  messages: unknown[],
): { level: "warn" | "error"; line: string } {
  const formattedExtra = messages.map(serializeAuthLogValue).filter(Boolean);

  if (codeOrError instanceof Error) {
    const authType =
      "type" in codeOrError && typeof codeOrError.type === "string"
        ? codeOrError.type
        : codeOrError.name || "AuthError";

    const causeErr =
      codeOrError.cause &&
      typeof codeOrError.cause === "object" &&
      "err" in codeOrError.cause
        ? (codeOrError.cause as { err: unknown }).err
        : null;

    const causeText = causeErr ? serializeAuthLogValue(causeErr) : null;
    const causeIsMissingSecret =
      (causeErr instanceof Error && causeErr.name === "MissingSecret") ||
      (typeof causeText === "string" && /MissingSecret/i.test(causeText));

    const parts = [
      causeText ?? codeOrError.message,
      ...formattedExtra,
    ].filter((part): part is string => Boolean(part && part.trim()));

    const safeDetails = redactAuthLogMessage(parts.join(" "));
    const level: "warn" | "error" =
      authType === "JWTSessionError" && !causeIsMissingSecret
        ? "warn"
        : "error";

    return {
      level,
      line: safeDetails
        ? `[auth][${authType}] ${safeDetails}`
        : `[auth][${authType}]`,
    };
  }

  const code = String(codeOrError);
  const safe = redactAuthLogMessage(formattedExtra.join(" "));
  return {
    level: code === "JWTSessionError" ? "warn" : "error",
    line: safe ? `[auth][${code}] ${safe}` : `[auth][${code}]`,
  };
}
