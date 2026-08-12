import { EmailJobData } from '@launchflow/shared';
import * as nodemailer from 'nodemailer';

function buildTransporter(): nodemailer.Transporter | null {
  const host = process.env.SMTP_HOST;
  if (!host) {
    return null;
  }
  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        }
      : undefined,
  });
}

const transporter = buildTransporter();

const from = process.env.SMTP_FROM ?? 'LaunchFlow <no-reply@example.com>';

export async function sendMail(message: EmailJobData): Promise<void> {
  if (!transporter) {
    console.warn(
      `[mailer] [DEV] Email not sent (SMTP not configured). To: ${message.to} | Subject: ${message.subject}\n${message.text}`,
    );
    return;
  }

  await transporter.sendMail({
    from,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}
