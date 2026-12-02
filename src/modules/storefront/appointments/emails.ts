import {
  APPOINTMENT_PURPOSE_LABELS,
  type AppointmentVisitPurposeCode,
} from "@/modules/storefront/appointments/constants";
import {
  escapeHtml,
  sanitizeEmailHeaderValue,
} from "@/modules/storefront/appointments/html";
import {
  MailConfigurationError,
  sendMail,
} from "@/modules/identity/mail/mailer";
import { resolveAppointmentBusinessNotifyRecipient } from "@/modules/storefront/appointments/notify-recipient";

export type AppointmentEmailPayload = {
  requestId: string;
  customerName: string;
  email: string;
  phone: string;
  preferredDateLabel: string;
  preferredTimeRange: string;
  purpose: AppointmentVisitPurposeCode;
  message: string | null;
};

export type AppointmentEmailAttemptResult =
  | { status: "SENT" }
  | { status: "SKIPPED"; errorCode: string }
  | { status: "FAILED"; errorCode: string };

function purposeLabel(purpose: AppointmentVisitPurposeCode): string {
  return APPOINTMENT_PURPOSE_LABELS[purpose];
}

function classifyMailError(error: unknown): {
  status: "SKIPPED" | "FAILED";
  errorCode: string;
} {
  if (error instanceof MailConfigurationError) {
    return { status: "SKIPPED", errorCode: "smtp_not_configured" };
  }
  return { status: "FAILED", errorCode: "smtp_delivery_failed" };
}

export async function sendCustomerAppointmentAcknowledgement(
  payload: AppointmentEmailPayload,
): Promise<AppointmentEmailAttemptResult> {
  const to = sanitizeEmailHeaderValue(payload.email);
  const name = sanitizeEmailHeaderValue(payload.customerName);
  const purpose = purposeLabel(payload.purpose);

  const subject = sanitizeEmailHeaderValue(
    "We received your appointment request — Mehmooda Aftab",
  );

  const text = [
    `Dear ${name},`,
    "",
    "Thank you for requesting an appointment with Mehmooda Aftab.",
    "",
    "Your request is PENDING. This message acknowledges receipt only — it does not confirm a booking or reserve a time slot.",
    "Our client care team will contact you to confirm your appointment.",
    "",
    `Preferred date: ${payload.preferredDateLabel}`,
    `Preferred time: ${payload.preferredTimeRange}`,
    `Purpose: ${purpose}`,
    "",
    "With care,",
    "Mehmooda Aftab Client Care",
  ].join("\n");

  const html = `
<p>Dear ${escapeHtml(name)},</p>
<p>Thank you for requesting an appointment with Mehmooda Aftab.</p>
<p><strong>Your request is PENDING.</strong> This message acknowledges receipt only — it does not confirm a booking or reserve a time slot. Our client care team will contact you to confirm your appointment.</p>
<ul>
<li>Preferred date: ${escapeHtml(payload.preferredDateLabel)}</li>
<li>Preferred time: ${escapeHtml(payload.preferredTimeRange)}</li>
<li>Purpose: ${escapeHtml(purpose)}</li>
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

export async function sendBusinessAppointmentNotification(
  payload: AppointmentEmailPayload,
  envSource:
    NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): Promise<AppointmentEmailAttemptResult> {
  const recipient = resolveAppointmentBusinessNotifyRecipient(envSource);
  if (!recipient) {
    return { status: "SKIPPED", errorCode: "notify_recipient_missing" };
  }

  const name = sanitizeEmailHeaderValue(payload.customerName);
  const email = sanitizeEmailHeaderValue(payload.email);
  const phone = sanitizeEmailHeaderValue(payload.phone);
  const purpose = purposeLabel(payload.purpose);
  const message = payload.message?.trim() || "(none)";

  const subject = sanitizeEmailHeaderValue(
    `New appointment request (${payload.requestId}) — PENDING`,
  );

  const text = [
    "A new atelier appointment REQUEST was submitted.",
    "Status: PENDING (not confirmed).",
    "",
    `Request id: ${payload.requestId}`,
    `Name: ${name}`,
    `Email: ${email}`,
    `Phone: ${phone}`,
    `Preferred date: ${payload.preferredDateLabel}`,
    `Preferred time: ${payload.preferredTimeRange}`,
    `Purpose: ${purpose}`,
    `Message: ${message}`,
  ].join("\n");

  const html = `
<p>A new atelier appointment <strong>REQUEST</strong> was submitted.</p>
<p><strong>Status: PENDING</strong> (not confirmed).</p>
<ul>
<li>Request id: ${escapeHtml(payload.requestId)}</li>
<li>Name: ${escapeHtml(name)}</li>
<li>Email: ${escapeHtml(email)}</li>
<li>Phone: ${escapeHtml(phone)}</li>
<li>Preferred date: ${escapeHtml(payload.preferredDateLabel)}</li>
<li>Preferred time: ${escapeHtml(payload.preferredTimeRange)}</li>
<li>Purpose: ${escapeHtml(purpose)}</li>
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

export type AppointmentStatusNotifyPayload = AppointmentEmailPayload & {
  status: "CONFIRMED" | "REJECTED" | "CANCELLED";
  adminNote: string | null;
};

/**
 * Notifies the customer after an admin status change.
 * Copy clearly distinguishes confirmed appointments from rejected/cancelled requests.
 * Never implies calendar integration or automated availability checking.
 */
export async function sendCustomerAppointmentStatusNotification(
  payload: AppointmentStatusNotifyPayload,
): Promise<AppointmentEmailAttemptResult> {
  const to = sanitizeEmailHeaderValue(payload.email);
  const name = sanitizeEmailHeaderValue(payload.customerName);
  const purpose = purposeLabel(payload.purpose);
  const note = payload.adminNote?.trim()
    ? sanitizeEmailHeaderValue(payload.adminNote.trim())
    : null;

  const statusCopy =
    payload.status === "CONFIRMED"
      ? {
          subject: "Your appointment is confirmed — Mehmooda Aftab",
          headline:
            "Your appointment request has been CONFIRMED by our client care team.",
          detail:
            "This confirms the appointment details below as arranged by our team. It does not reflect a connected calendar system.",
        }
      : payload.status === "REJECTED"
        ? {
            subject: "Update on your appointment request — Mehmooda Aftab",
            headline: "Your appointment request has been declined.",
            detail:
              "The request remains closed as REJECTED. Please contact client care if you would like to submit a new request.",
          }
        : {
            subject: "Your appointment has been cancelled — Mehmooda Aftab",
            headline:
              "Your appointment has been CANCELLED by our client care team.",
            detail:
              "This cancellation was completed by staff. Please contact client care if you would like to request a new appointment.",
          };

  const subject = sanitizeEmailHeaderValue(statusCopy.subject);

  const textLines = [
    `Dear ${name},`,
    "",
    statusCopy.headline,
    statusCopy.detail,
    "",
    `Status: ${payload.status}`,
    `Preferred date: ${payload.preferredDateLabel}`,
    `Preferred time: ${payload.preferredTimeRange}`,
    `Purpose: ${purpose}`,
  ];
  if (note) {
    textLines.push("", `Note from client care: ${note}`);
  }
  textLines.push("", "With care,", "Mehmooda Aftab Client Care");

  const noteHtml = note
    ? `<p>Note from client care: ${escapeHtml(note)}</p>`
    : "";

  const html = `
<p>Dear ${escapeHtml(name)},</p>
<p><strong>${escapeHtml(statusCopy.headline)}</strong></p>
<p>${escapeHtml(statusCopy.detail)}</p>
<ul>
<li>Status: ${escapeHtml(payload.status)}</li>
<li>Preferred date: ${escapeHtml(payload.preferredDateLabel)}</li>
<li>Preferred time: ${escapeHtml(payload.preferredTimeRange)}</li>
<li>Purpose: ${escapeHtml(purpose)}</li>
</ul>
${noteHtml}
<p>With care,<br/>Mehmooda Aftab Client Care</p>
`.trim();

  try {
    await sendMail({ to, subject, text: textLines.join("\n"), html });
    return { status: "SENT" };
  } catch (error: unknown) {
    return classifyMailError(error);
  }
}
