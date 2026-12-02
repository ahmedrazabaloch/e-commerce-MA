import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export class StaffSessionUpgradeTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StaffSessionUpgradeTokenError";
  }
}

interface UpgradePayload {
  userId: string;
  sid: string;
  exp: number;
  nonce: string;
}

function signPayload(payload: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(payload, "utf8")
    .digest("base64url");
}

/**
 * Server-minted, short-lived HMAC token proving MFA completion already
 * created a STAFF AuthSessionControl. Not forgeable without AUTH_SECRET.
 */
export function mintStaffSessionUpgradeToken(params: {
  userId: string;
  sid: string;
  secret: string;
  ttlMs?: number;
}): string {
  const body: UpgradePayload = {
    userId: params.userId,
    sid: params.sid,
    exp: Date.now() + (params.ttlMs ?? 60_000),
    nonce: randomBytes(16).toString("base64url"),
  };
  const payload = Buffer.from(JSON.stringify(body), "utf8").toString(
    "base64url",
  );
  const signature = signPayload(payload, params.secret);
  return `${payload}.${signature}`;
}

export function verifyStaffSessionUpgradeToken(
  token: string,
  secret: string,
): { userId: string; sid: string } {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    throw new StaffSessionUpgradeTokenError("Malformed upgrade token.");
  }

  const [payload, signature] = parts;
  const expected = signPayload(payload, secret);
  const sigBuf = Buffer.from(signature, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    throw new StaffSessionUpgradeTokenError("Invalid upgrade token signature.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw new StaffSessionUpgradeTokenError("Invalid upgrade token payload.");
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    typeof (parsed as UpgradePayload).userId !== "string" ||
    typeof (parsed as UpgradePayload).sid !== "string" ||
    typeof (parsed as UpgradePayload).exp !== "number" ||
    typeof (parsed as UpgradePayload).nonce !== "string"
  ) {
    throw new StaffSessionUpgradeTokenError(
      "Upgrade token claims are invalid.",
    );
  }

  const claims = parsed as UpgradePayload;
  if (claims.exp <= Date.now()) {
    throw new StaffSessionUpgradeTokenError("Upgrade token expired.");
  }

  return { userId: claims.userId, sid: claims.sid };
}
