import {
  MailConfigurationError,
  sendMail,
} from "@/modules/identity/mail/mailer";
import {
  escapeHtml,
  sanitizeEmailHeaderValue,
} from "@/modules/storefront/appointments/html";
import { buildNewsletterUnsubscribeUrl } from "@/modules/storefront/newsletter/public-origin";

export type NewsletterWelcomeEmailPayload = {
  email: string;
  /** Raw unsubscribe token — used only to build the link; never logged or persisted here. */
  unsubscribeToken: string;
};

export type NewsletterEmailAttemptResult =
  | { status: "SENT" }
  | { status: "SKIPPED"; errorCode: string }
  | { status: "FAILED"; errorCode: string };

function classifyMailError(error: unknown): {
  status: "SKIPPED" | "FAILED";
  errorCode: string;
} {
  if (error instanceof MailConfigurationError) {
    return { status: "SKIPPED", errorCode: "smtp_not_configured" };
  }
  return { status: "FAILED", errorCode: "smtp_delivery_failed" };
}

/**
 * Subscription acknowledgement / welcome email (not double-opt-in).
 * Includes a secure unsubscribe link (token only — no email or subscriber id).
 */
export async function sendNewsletterWelcomeEmail(
  payload: NewsletterWelcomeEmailPayload,
  envSource:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): Promise<NewsletterEmailAttemptResult> {
  const to = sanitizeEmailHeaderValue(payload.email);
  const unsubscribeUrl = buildNewsletterUnsubscribeUrl(
    payload.unsubscribeToken,
    envSource,
  );

  const subject = sanitizeEmailHeaderValue(
    "You are subscribed — Mehmooda Aftab",
  );

  const text = [
    "Thank you for subscribing to Mehmooda Aftab updates.",
    "",
    "This message confirms your subscription. You will receive atelier news and announcements when we send them.",
    "",
    "To unsubscribe at any time, open this link and confirm:",
    unsubscribeUrl,
    "",
    "With care,",
    "Mehmooda Aftab",
  ].join("\n");

  const html = `
<p>Thank you for subscribing to Mehmooda Aftab updates.</p>
<p>This message confirms your subscription. You will receive atelier news and announcements when we send them.</p>
<p><a href="${escapeHtml(unsubscribeUrl)}">Unsubscribe</a> — open the link and confirm to stop these emails.</p>
<p>With care,<br/>Mehmooda Aftab</p>
`.trim();

  try {
    await sendMail({ to, subject, text, html });
    return { status: "SENT" };
  } catch (error: unknown) {
    return classifyMailError(error);
  }
}
