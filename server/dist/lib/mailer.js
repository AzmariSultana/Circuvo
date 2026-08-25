"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendEmail = sendEmail;
exports.buildVerificationCodeEmail = buildVerificationCodeEmail;
exports.buildPasswordResetCodeEmail = buildPasswordResetCodeEmail;
exports.buildNotificationEmail = buildNotificationEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
const env_1 = require("./env");
const logger_1 = require("./logger");
let transporter = null;
function getTransporter() {
    const user = env_1.env.EMAIL_USER || env_1.env.SMTP_USER;
    const pass = env_1.env.EMAIL_PASS || env_1.env.SMTP_PASS;
    if (!env_1.env.SMTP_HOST || !user || !pass) {
        return null;
    }
    if (!transporter) {
        transporter = nodemailer_1.default.createTransport({
            host: env_1.env.SMTP_HOST,
            port: env_1.env.SMTP_PORT,
            secure: env_1.env.SMTP_PORT === 465,
            auth: { user, pass },
            connectionTimeout: 10000,
            greetingTimeout: 10000,
            socketTimeout: 10000,
        });
    }
    return transporter;
}
async function sendEmail(opts) {
    const user = env_1.env.EMAIL_USER || env_1.env.SMTP_USER;
    const pass = env_1.env.EMAIL_PASS || env_1.env.SMTP_PASS;
    // Render Firewall Workaround: If the user is using Resend, bypass the blocked 
    // SMTP ports entirely and send the email over standard HTTPS (port 443) using the REST API.
    if (user === "resend" && pass) {
        const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${pass}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                from: env_1.env.EMAIL_FROM,
                to: opts.to,
                subject: opts.subject,
                html: opts.html,
                text: opts.text
            })
        });
        if (!res.ok) {
            const errText = await res.text();
            throw new Error(`Resend API Error: ${res.status} - ${errText}`);
        }
        return;
    }
    // Fallback to traditional Nodemailer SMTP for other providers
    const client = getTransporter();
    if (!client) {
        logger_1.logger.warn({ to: opts.to }, "Email not sent — SMTP is not configured");
        return;
    }
    await client.sendMail({
        from: env_1.env.EMAIL_FROM,
        to: opts.to,
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
    });
}
/**
 * Kept deliberately plain (no images, no tracking pixel, no link-heavy layout,
 * a real plain-text alternative) — this is the profile most mailbox providers'
 * spam filters expect from a one-time transactional code, versus a marketing-
 * styled HTML email. The domain behind EMAIL_FROM still needs SPF/DKIM/DMARC
 * verified in Resend for inbox placement; content alone can't fix that.
 */
function buildVerificationCodeEmail(fullName, code) {
    const firstName = fullName.trim().split(" ")[0] || "there";
    const subject = `Your Circuvo verification code is ${code}`;
    const text = [
        `Hi ${firstName},`,
        ``,
        `Your Circuvo email verification code is: ${code}`,
        ``,
        `Enter this code in the app to verify your email address. This code expires in 30 minutes.`,
        ``,
        `If you didn't create a Circuvo account, you can safely ignore this email.`,
        ``,
        `— The Circuvo Team`,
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
                <p style="margin:0 0 16px 0;font-size:15px;line-height:22px;color:#1f2937;">Hi ${firstName},</p>
                <p style="margin:0 0 24px 0;font-size:15px;line-height:22px;color:#1f2937;">
                  Use the code below to verify your email address for your Circuvo account.
                </p>
                <p style="margin:0 0 24px 0;text-align:center;">
                  <span style="display:inline-block;font-size:32px;font-weight:700;letter-spacing:8px;color:#14532d;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;padding:16px 24px;">${code}</span>
                </p>
                <p style="margin:0 0 16px 0;font-size:14px;line-height:20px;color:#4b5563;">
                  This code expires in 30 minutes. If you didn't create a Circuvo account, you can safely ignore this email.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 32px 32px;border-top:1px solid #e5e7eb;">
                <p style="margin:16px 0 0 0;font-size:12px;line-height:18px;color:#9ca3af;">
                  Circuvo — this is a one-time transactional message sent because an account was created with this email address.
                </p>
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
/**
 * Same plain, spam-safe profile as buildVerificationCodeEmail — a password
 * reset code is the highest-stakes OTP this app sends, so it gets the same
 * minimal, link-free treatment.
 */
function buildPasswordResetCodeEmail(fullName, code) {
    const firstName = fullName.trim().split(" ")[0] || "there";
    const subject = `Your Circuvo password reset code is ${code}`;
    const text = [
        `Hi ${firstName},`,
        ``,
        `We received a request to reset your Circuvo password. Your reset code is: ${code}`,
        ``,
        `Enter this code in the app to choose a new password. This code expires in 15 minutes.`,
        ``,
        `If you didn't request a password reset, you can safely ignore this email — your password won't be changed.`,
        ``,
        `— The Circuvo Team`,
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
                <p style="margin:0 0 16px 0;font-size:15px;line-height:22px;color:#1f2937;">Hi ${firstName},</p>
                <p style="margin:0 0 24px 0;font-size:15px;line-height:22px;color:#1f2937;">
                  We received a request to reset your Circuvo password. Use the code below to choose a new one.
                </p>
                <p style="margin:0 0 24px 0;text-align:center;">
                  <span style="display:inline-block;font-size:32px;font-weight:700;letter-spacing:8px;color:#14532d;background-color:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;padding:16px 24px;">${code}</span>
                </p>
                <p style="margin:0 0 16px 0;font-size:14px;line-height:20px;color:#4b5563;">
                  This code expires in 15 minutes. If you didn't request a password reset, you can safely ignore this email — your password won't be changed.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 32px 32px;border-top:1px solid #e5e7eb;">
                <p style="margin:16px 0 0 0;font-size:12px;line-height:18px;color:#9ca3af;">
                  Circuvo — this is a one-time transactional message sent because a password reset was requested for this email address.
                </p>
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
/**
 * Generic notification email — mirrors the same plain, spam-safe profile as
 * buildVerificationCodeEmail (no images, real plain-text alternative, one
 * link). Used for pickup-update and rewards/referral notification emails,
 * which are opt-in per user preference rather than one-time codes.
 */
function escapeHtml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}
function buildNotificationEmail(title, message) {
    const siteUrl = env_1.env.CLIENT_ORIGIN[0] ?? "https://circuvo.com";
    const subject = title;
    const safeTitle = escapeHtml(title);
    const safeMessage = escapeHtml(message);
    const text = [
        title,
        ``,
        message,
        ``,
        `Open Circuvo: ${siteUrl}`,
        ``,
        `You're receiving this because it's enabled in your Circuvo notification preferences — you can turn it off anytime from your profile page.`,
        ``,
        `— The Circuvo Team`,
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
                <p style="margin:0 0 12px 0;font-size:17px;font-weight:700;line-height:24px;color:#111827;">${safeTitle}</p>
                <p style="margin:0 0 24px 0;font-size:15px;line-height:22px;color:#1f2937;">${safeMessage}</p>
                <p style="margin:0 0 8px 0;">
                  <a href="${siteUrl}" style="display:inline-block;font-size:14px;font-weight:600;color:#ffffff;background-color:#15803d;border-radius:6px;padding:10px 20px;text-decoration:none;">Open Circuvo</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 32px 32px;border-top:1px solid #e5e7eb;">
                <p style="margin:16px 0 0 0;font-size:12px;line-height:18px;color:#9ca3af;">
                  You're receiving this because it's enabled in your Circuvo notification preferences — you can turn it off anytime from your profile page.
                </p>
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
