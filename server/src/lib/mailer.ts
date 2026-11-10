import nodemailer from "nodemailer";
import { env } from "./env";
import { logger } from "./logger";
import {
  renderEmailVerificationContent,
  renderNotificationEmailMeta,
  renderPasswordResetEmailContent,
  type AppLocale,
} from "./serverI18n";

let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;

function getTransporter() {
  const user = env.EMAIL_USER || env.SMTP_USER;
  const pass = env.EMAIL_PASS || env.SMTP_PASS;

  if (!env.SMTP_HOST || !user || !pass) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user, pass },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });
  }
  return transporter;
}

interface SendEmailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export async function sendEmail(opts: SendEmailOptions): Promise<void> {
  const user = env.EMAIL_USER || env.SMTP_USER;
  const pass = env.EMAIL_PASS || env.SMTP_PASS;

  // Render Firewall Workaround: If the user is using Resend, bypass blocked
  // SMTP ports and send over HTTPS (port 443) using the REST API.
  if (user === "resend" && pass) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pass}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Resend API Error: ${res.status} - ${errText}`);
    }
    return;
  }

  const client = getTransporter();
  if (!client) {
    logger.warn({ to: opts.to }, "Email not sent: SMTP is not configured");
    return;
  }

  await client.sendMail({
    from: env.EMAIL_FROM,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    text: opts.text,
  });
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildOtpHtml(copy: {
  greeting: string;
  intro: string;
  expiry: string;
  footer: string;
  code: string;
}): string {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background-color:#f7f8fa;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f7f8fa;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid #e5e7eb;border-radius:8px;max-width:480px;width:100%;">
            <tr>
              <td style="padding:32px 32px 8px 32px;">
                <p style="margin:0 0 16px 0;font-size:15px;line-height:22px;color:#1f2937;">${escapeHtml(copy.greeting)}</p>
                <p style="margin:0 0 24px 0;font-size:15px;line-height:22px;color:#1f2937;">${escapeHtml(copy.intro)}</p>
                <p style="margin:0 0 24px 0;text-align:center;">
                  <span style="display:inline-block;font-size:32px;font-weight:700;letter-spacing:8px;color:#14532d;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;padding:16px 24px;">${escapeHtml(copy.code)}</span>
                </p>
                <p style="margin:0 0 16px 0;font-size:14px;line-height:20px;color:#4b5563;">${escapeHtml(copy.expiry)}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 32px 32px;border-top:1px solid #e5e7eb;">
                <p style="margin:16px 0 0 0;font-size:12px;line-height:18px;color:#9ca3af;">${escapeHtml(copy.footer)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/**
 * Kept deliberately plain (no images, no tracking pixel, no link-heavy layout,
 * and a real plain-text alternative) for reliable spam-free OTP delivery.
 */
export function buildVerificationCodeEmail(
  fullName: string,
  code: string,
  locale: AppLocale = "bn",
): { subject: string; html: string; text: string } {
  const copy = renderEmailVerificationContent(fullName, code, locale);
  const text = [
    copy.greeting,
    ``,
    copy.intro,
    code,
    ``,
    copy.expiry,
    ``,
    copy.signoff,
  ].join("\n");

  const html = buildOtpHtml({ ...copy, code });
  return { subject: copy.subject, html, text };
}

export function buildPasswordResetCodeEmail(
  fullName: string,
  code: string,
  locale: AppLocale = "bn",
): { subject: string; html: string; text: string } {
  const copy = renderPasswordResetEmailContent(fullName, code, locale);
  const text = [
    copy.greeting,
    ``,
    copy.intro,
    code,
    ``,
    copy.expiry,
    ``,
    copy.signoff,
  ].join("\n");

  const html = buildOtpHtml({ ...copy, code });
  return { subject: copy.subject, html, text };
}

/**
 * Mandatory account-status email (ban/unban, verification approval/rejection).
 * Never gated by notification preferences.
 */
export function buildAccountStatusEmail(
  fullName: string,
  title: string,
  message: string,
  locale: AppLocale = "bn",
): { subject: string; html: string; text: string } {
  const firstName = fullName.trim().split(" ")[0] || (locale === "bn" ? "বন্ধু" : "there");
  const siteUrl = env.CLIENT_ORIGIN[0] ?? "https://circuvo.com";
  const subject = title;
  const greeting = locale === "bn" ? `সালাম/আদাব ${firstName},` : `Hi ${firstName},`;
  const ctaLabel = locale === "bn" ? "সার্কুভো খুলুন" : "Open Circuvo";
  const footer =
    locale === "bn"
      ? "এটি আপনার সার্কুভো অ্যাকাউন্ট সংক্রান্ত স্বয়ংক্রিয় বার্তা।"
      : "This is an automated message regarding your Circuvo account.";
  const signoff = locale === "bn" ? "সার্কুভো টিম" : "The Circuvo Team";

  const text = [greeting, ``, message, ``, `${ctaLabel}: ${siteUrl}`, ``, signoff].join("\n");

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:0;background-color:#f7f8fa;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f7f8fa;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid #e5e7eb;border-radius:8px;max-width:480px;width:100%;">
            <tr>
              <td style="padding:32px 32px 8px 32px;">
                <p style="margin:0 0 16px 0;font-size:15px;line-height:22px;color:#1f2937;">${escapeHtml(greeting)}</p>
                <p style="margin:0 0 12px 0;font-size:17px;font-weight:700;line-height:24px;color:#111827;">${escapeHtml(title)}</p>
                <p style="margin:0 0 24px 0;font-size:15px;line-height:22px;color:#1f2937;">${escapeHtml(message)}</p>
                <p style="margin:0 0 8px 0;">
                  <a href="${siteUrl}" style="display:inline-block;font-size:14px;font-weight:600;color:#ffffff;background-color:#15803d;border-radius:6px;padding:10px 20px;text-decoration:none;">${escapeHtml(ctaLabel)}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 32px 32px;border-top:1px solid #e5e7eb;">
                <p style="margin:16px 0 0 0;font-size:12px;line-height:18px;color:#9ca3af;">${escapeHtml(footer)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}

export function buildNotificationEmail(
  title: string,
  message: string,
  locale: AppLocale = "bn",
  isSecurityEmail = false,
): { subject: string; html: string; text: string } {
  const siteUrl = env.CLIENT_ORIGIN[0] ?? "https://circuvo.com";
  const subject = title;
  const meta = renderNotificationEmailMeta(locale, isSecurityEmail);

  const text = [
    title,
    ``,
    message,
    ``,
    `${meta.ctaLabel}: ${siteUrl}`,
    ``,
    meta.footer,
    ``,
    meta.signoff,
  ].join("\n");

  const html = `<!doctype html>
<html>
  <body style="margin:0;padding:0;background-color:#f7f8fa;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f7f8fa;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="background-color:#ffffff;border:1px solid #e5e7eb;border-radius:8px;max-width:480px;width:100%;">
            <tr>
              <td style="padding:32px 32px 8px 32px;">
                <p style="margin:0 0 12px 0;font-size:17px;font-weight:700;line-height:24px;color:#111827;">${escapeHtml(title)}</p>
                <p style="margin:0 0 24px 0;font-size:15px;line-height:22px;color:#1f2937;">${escapeHtml(message)}</p>
                <p style="margin:0 0 8px 0;">
                  <a href="${siteUrl}" style="display:inline-block;font-size:14px;font-weight:600;color:#ffffff;background-color:#15803d;border-radius:6px;padding:10px 20px;text-decoration:none;">${escapeHtml(meta.ctaLabel)}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 32px 32px;border-top:1px solid #e5e7eb;">
                <p style="margin:16px 0 0 0;font-size:12px;line-height:18px;color:#9ca3af;">${escapeHtml(meta.footer)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, html, text };
}
