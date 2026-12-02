/**
 * Pure helpers for the Super Admin bootstrap CLI.
 * Kept separate from the entrypoint so unit tests never open a database.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Strip a lone `--` token (pnpm script separator) without treating it as a value. */
export function normalizeBootstrapArgv(argv: string[]): string[] {
  return argv.filter((token) => token !== "--");
}

/**
 * Reads and validates `--email <value>`.
 * Normalizes with NFKC + lowercase trim. Never logs secrets.
 */
export function parseBootstrapEmailArg(argv: string[]): string {
  const args = normalizeBootstrapArgv(argv);
  const index = args.indexOf("--email");
  if (index === -1 || args[index + 1] === undefined) {
    throw new Error(
      "Usage: pnpm exec tsx scripts/bootstrap-super-admin.ts --email <verified-email>",
    );
  }

  const raw = args[index + 1]!;
  if (raw === "--email" || raw.startsWith("--")) {
    throw new Error(
      "Usage: pnpm exec tsx scripts/bootstrap-super-admin.ts --email <verified-email>",
    );
  }

  const email = raw.normalize("NFKC").toLowerCase().trim();
  if (!email || !EMAIL_PATTERN.test(email)) {
    throw new Error("Invalid --email value. Provide a verified account email.");
  }

  return email;
}

/**
 * Fail-closed BOOTSTRAP_SECRET resolver.
 * Never substitutes AUTH_SECRET or STAFF_MFA_ENCRYPTION_KEY.
 * Process-level values already in `env` win over later dotenv fills when
 * dotenv is loaded with default non-override behavior before this runs.
 */
export function resolveBootstrapSecret(
  env: NodeJS.ProcessEnv | Record<string, string | undefined>,
): string {
  const secret = env.BOOTSTRAP_SECRET?.trim();
  if (!secret) {
    throw new Error("BOOTSTRAP_SECRET is required.");
  }
  return secret;
}
