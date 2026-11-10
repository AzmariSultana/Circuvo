import { issueCode } from "./oneTimeCodes";
import { buildVerificationCodeEmail, sendEmail } from "./mailer";
import { logger } from "./logger";
import type { AppLocale } from "./serverI18n";

export const EMAIL_VERIFICATION_CODE_TTL_MS = 30 * 60 * 1000;

/** Returns false when the resend cooldown blocked a new code. */
export async function issueEmailVerificationCode(
  userId: string,
  email: string,
  fullName: string,
  locale: AppLocale,
): Promise<boolean> {
  const code = await issueCode("email", userId, EMAIL_VERIFICATION_CODE_TTL_MS);
  if (!code) return false;

  const { subject, html, text } = buildVerificationCodeEmail(fullName, code, locale);
  void sendEmail({ to: email, subject, html, text }).catch((err) => {
    logger.error({ err, userId }, "Failed to send email verification code");
  });
  return true;
}
