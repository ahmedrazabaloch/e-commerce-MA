import {
  escapeHtml,
  sanitizeEmailHeaderValue,
} from "@/modules/storefront/appointments/html";
import {
  MailConfigurationError,
  sendMail,
} from "@/modules/identity/mail/mailer";
import { QUOTATION_STATUS_LABELS } from "@/modules/storefront/quotations/constants";
import { resolveQuotationBusinessNotifyRecipient } from "@/modules/storefront/quotations/notify-recipient";

export type QuotationEmailPayload = {
  inquiryId: string;
  customerName: string;
  email: string;
  phone: string;
  productName: string;
  productSlug: string;
  fabricCode: string | null;
  fabricName: string | null;
  selectedSize: string | null;
  message: string | null;
};

export type QuotationEmailAttemptResult =
  | { status: "SENT" }
  | { status: "SKIPPED"; errorCode: string }
  | { status: "FAILED"; errorCode: string };

export type QuotationStatusNotifyPayload = QuotationEmailPayload & {
  status: "RESPONDED" | "ACCEPTED" | "REJECTED";
  adminResponse: string | null;
};

function classifyMailError(error: unknown): {
  status: "SKIPPED" | "FAILED";
  errorCode: string;
} {
  if (error instanceof MailConfigurationError) {
    return { status: "SKIPPED", errorCode: "smtp_not_configured" };
  }
  return { status: "FAILED", errorCode: "smtp_delivery_failed" };
}

function fabricLabel(payload: QuotationEmailPayload): string {
  const parts = [payload.fabricName, payload.fabricCode].filter(
    (value): value is string => Boolean(value?.trim()),
  );
  return parts.length > 0 ? parts.join(" · ") : "(none)";
}

export async function sendCustomerQuotationAcknowledgement(
  payload: QuotationEmailPayload,
): Promise<QuotationEmailAttemptResult> {
  const to = sanitizeEmailHeaderValue(payload.email);
  const name = sanitizeEmailHeaderValue(payload.customerName);
  const productName = sanitizeEmailHeaderValue(payload.productName);
  const size = payload.selectedSize
    ? sanitizeEmailHeaderValue(payload.selectedSize)
    : null;

  const subject = sanitizeEmailHeaderValue(
    "We received your quotation request — Mehmooda Aftab",
  );

  const text = [
    `Dear ${name},`,
    "",
    "Thank you for requesting a quotation from Mehmooda Aftab.",
    "",
    "Your inquiry is PENDING. This message acknowledges receipt only — it is not a confirmed purchase, accepted price, or order.",
    "Our client care team will review your request and respond.",
    "",
    `Piece: ${productName}`,
    size ? `Size: ${size}` : "Size: (not specified)",
    `Fabric: ${fabricLabel(payload)}`,
    "",
    "With care,",
    "Mehmooda Aftab Client Care",
  ].join("\n");

  const html = `
<p>Dear ${escapeHtml(name)},</p>
<p>Thank you for requesting a quotation from Mehmooda Aftab.</p>
<p><strong>Your inquiry is PENDING.</strong> This message acknowledges receipt only — it is not a confirmed purchase, accepted price, or order. Our client care team will review your request and respond.</p>
<ul>
<li>Piece: ${escapeHtml(productName)}</li>
<li>Size: ${escapeHtml(size ?? "(not specified)")}</li>
<li>Fabric: ${escapeHtml(fabricLabel(payload))}</li>
</ul>
<p>With care,<br/>Mehmooda Aftab Client Care</p>
`.trim();

  try {
    await sendMail({ to, subject, text, html });
    return { status: "SENT" };
  } catch (error: unknown) {
    return classifyMailError(error);
  }
}

export async function sendBusinessQuotationNotification(
  payload: QuotationEmailPayload,
  envSource:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): Promise<QuotationEmailAttemptResult> {
  const recipient = resolveQuotationBusinessNotifyRecipient(envSource);
  if (!recipient) {
    return { status: "SKIPPED", errorCode: "notify_recipient_missing" };
  }

  const name = sanitizeEmailHeaderValue(payload.customerName);
  const email = sanitizeEmailHeaderValue(payload.email);
  const phone = sanitizeEmailHeaderValue(payload.phone);
  const productName = sanitizeEmailHeaderValue(payload.productName);
  const productSlug = sanitizeEmailHeaderValue(payload.productSlug);
  const size = payload.selectedSize
    ? sanitizeEmailHeaderValue(payload.selectedSize)
    : "(not specified)";
  const message = payload.message?.trim() || "(none)";

  const subject = sanitizeEmailHeaderValue(
    `New quotation inquiry (${payload.inquiryId}) — PENDING`,
  );

  const text = [
    "A new product quotation INQUIRY was submitted.",
    "Status: PENDING (not a purchase).",
    "",
    `Inquiry id: ${payload.inquiryId}`,
    `Name: ${name}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    `Product: ${productName} (${productSlug})`,
    `Size: ${size}`,
    `Fabric: ${fabricLabel(payload)}`,
    `Message: ${message}`,
  ].join("\n");

  const html = `
<p>A new product quotation <strong>INQUIRY</strong> was submitted.</p>
<p><strong>Status: PENDING</strong> (not a purchase).</p>
<ul>
<li>Inquiry id: ${escapeHtml(payload.inquiryId)}</li>
<li>Name: ${escapeHtml(name)}</li>
<li>Email: ${escapeHtml(email)}</li>
<li>Phone: ${escapeHtml(phone)}</li>
<li>Product: ${escapeHtml(productName)} (${escapeHtml(productSlug)})</li>
<li>Size: ${escapeHtml(size)}</li>
<li>Fabric: ${escapeHtml(fabricLabel(payload))}</li>
<li>Message: ${escapeHtml(message)}</li>
</ul>
`.trim();

  try {
    await sendMail({ to: recipient, subject, text, html });
    return { status: "SENT" };
  } catch (error: unknown) {
    return classifyMailError(error);
  }
}

/**
 * Notifies the customer after an admin status change.
 * Copy never implies checkout, payment, or a confirmed purchase.
 */
export async function sendCustomerQuotationStatusNotification(
  payload: QuotationStatusNotifyPayload,
): Promise<QuotationEmailAttemptResult> {
  const to = sanitizeEmailHeaderValue(payload.email);
  const name = sanitizeEmailHeaderValue(payload.customerName);
  const productName = sanitizeEmailHeaderValue(payload.productName);
  const response = payload.adminResponse?.trim()
    ? sanitizeEmailHeaderValue(payload.adminResponse.trim())
    : null;
  const statusLabel = QUOTATION_STATUS_LABELS[payload.status];

  const statusCopy =
    payload.status === "RESPONDED"
      ? {
          subject: "Update on your quotation request — Mehmooda Aftab",
          headline:
            "Our client care team has responded to your quotation inquiry.",
          detail:
            "This is a reply to your inquiry only. It is not a confirmed purchase or checkout.",
        }
      : payload.status === "ACCEPTED"
        ? {
            subject: "Your quotation inquiry was accepted — Mehmooda Aftab",
            headline:
              "Your quotation inquiry has been marked ACCEPTED by client care.",
            detail:
              "Acceptance of the inquiry does not place an order or process payment. Next steps will be arranged with you offline.",
          }
        : {
            subject: "Update on your quotation request — Mehmooda Aftab",
            headline: "Your quotation inquiry has been declined.",
            detail:
              "The inquiry remains closed as REJECTED. Please contact client care if you would like to submit a new request.",
          };

  const subject = sanitizeEmailHeaderValue(statusCopy.subject);

  const textLines = [
    `Dear ${name},`,
    "",
    statusCopy.headline,
    statusCopy.detail,
    "",
    `Status: ${statusLabel}`,
    `Piece: ${productName}`,
  ];
  if (response) {
    textLines.push("", `Response from client care: ${response}`);
  }
  textLines.push("", "With care,", "Mehmooda Aftab Client Care");

  const responseHtml = response
    ? `<p>Response from client care: ${escapeHtml(response)}</p>`
    : "";

  const html = `
<p>Dear ${escapeHtml(name)},</p>
<p><strong>${escapeHtml(statusCopy.headline)}</strong></p>
<p>${escapeHtml(statusCopy.detail)}</p>
<ul>
<li>Status: ${escapeHtml(statusLabel)}</li>
<li>Piece: ${escapeHtml(productName)}</li>
</ul>
${responseHtml}
<p>With care,<br/>Mehmooda Aftab Client Care</p>
`.trim();

  try {
    await sendMail({ to, subject, text: textLines.join("\n"), html });
    return { status: "SENT" };
  } catch (error: unknown) {
    return classifyMailError(error);
  }
}
