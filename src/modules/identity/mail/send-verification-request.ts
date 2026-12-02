import type { EmailConfig } from "@auth/core/providers/email";
import { getPrismaClient } from "@/lib/db";
import {
  AuthConfigurationError,
  requireAuthSecret,
} from "@/modules/identity/auth-config";
import { hashAuthJsVerificationToken } from "@/modules/identity/crypto/auth-js-hash";
import { sendMail } from "@/modules/identity/mail/mailer";
import { recordVerificationDeliveryFailure } from "@/modules/identity/tokens/verification-tokens";

type SendVerificationRequestParams = Parameters<
  NonNullable<EmailConfig["sendVerificationRequest"]>
>[0];

/**
 * Auth.js Magic Link email sender.
 * On SMTP failure: advisory-locked tombstone + consume matching token, then throw.
 */
export async function sendVerificationRequest(
  params: SendVerificationRequestParams,
): Promise<void> {
  let secret: string;
  try {
    secret = params.provider.secret ?? requireAuthSecret();
  } catch (error: unknown) {
    if (error instanceof AuthConfigurationError) {
      throw error;
    }
    throw new AuthConfigurationError(
      "AUTH_SECRET is required to send Magic Link verification email.",
    );
  }

  if (!secret) {
    throw new AuthConfigurationError(
      "AUTH_SECRET is required to send Magic Link verification email.",
    );
  }

  const tokenHash = hashAuthJsVerificationToken(params.token, secret);
  const prisma = getPrismaClient();

  try {
    await sendMail({
      to: params.identifier,
      subject: "Sign in to Mehmooda Aftab",
      text: `Sign in to Mehmooda Aftab:\n${params.url}\n\nThis link expires at ${params.expires.toISOString()}.`,
      html: `<p>Sign in to Mehmooda Aftab:</p><p><a href="${params.url}">Sign in</a></p><p>This link expires at ${params.expires.toISOString()}.</p>`,
    });
  } catch (error: unknown) {
    await recordVerificationDeliveryFailure(prisma, {
      identifier: params.identifier,
      tokenHash,
      reason: "smtp_delivery_failed",
    });
    throw error;
  }
}
