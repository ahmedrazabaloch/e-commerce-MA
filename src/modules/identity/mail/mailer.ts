import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { parseEnv, type AppEnv } from "@/lib/env";

export class MailConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MailConfigurationError";
  }
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

function requireSmtpConfig(env: AppEnv): {
  host: string;
  port: number;
  user: string;
  password: string;
  from: string;
} {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, EMAIL_FROM } = env;

  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !EMAIL_FROM) {
    throw new MailConfigurationError(
      "SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and EMAIL_FROM are required to send email.",
    );
  }

  return {
    host: SMTP_HOST,
    port: SMTP_PORT,
    user: SMTP_USER,
    password: SMTP_PASSWORD,
    from: EMAIL_FROM,
  };
}

let cachedTransporter: Transporter | undefined;

export function getMailTransporter(
  source: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): { transporter: Transporter; from: string } {
  const smtp = requireSmtpConfig(parseEnv(source));

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: {
        user: smtp.user,
        pass: smtp.password,
      },
    });
  }

  return { transporter: cachedTransporter, from: smtp.from };
}

export async function sendMail(message: MailMessage): Promise<void> {
  const { transporter, from } = getMailTransporter();
  await transporter.sendMail({
    from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}

/** Test helper. */
export function resetMailTransporterForTests(): void {
  cachedTransporter = undefined;
}
