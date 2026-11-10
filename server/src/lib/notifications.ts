import type { NotificationType, Role } from "@prisma/client";
import { prisma } from "./prisma";
import { getIO, userRoomName } from "../realtime/socket";
import { logger } from "./logger";
import { sendEmail, buildNotificationEmail } from "./mailer";
import { resolveNotificationUrl, sendWebPushToUser } from "./webPush";
import {
  normalizeLocale,
  renderNotificationText,
  type AppLocale,
  type ServerNotificationTemplate,
} from "./serverI18n";

export const NOTIFICATION_RECEIVED_EVENT = "notification:received";

const DELETED_EMAIL_SUFFIX = "@deleted.circuvo.invalid";

export type EmailPreferenceField =
  | "emailNotificationsEnabled"
  | "rewardsEmailNotificationsEnabled"
  | "securityAlways";

interface BaseCreateNotificationOptions {
  userId: string;
  type: NotificationType;
  relatedPickupRequestId?: string;
  url?: string;
  userRole?: Role;
  /**
   * When set, also emails the user if they have a valid email address:
   * - "emailNotificationsEnabled" / "rewardsEmailNotificationsEnabled": gated by preference.
   * - "securityAlways": always sends when a non-deleted email exists on file.
   */
  emailPreference?: EmailPreferenceField;
}

export type CreateNotificationOptions = BaseCreateNotificationOptions &
  (
    | { template: ServerNotificationTemplate; title?: never; message?: never }
    | { template?: never; title: string; message: string }
  );

export async function createNotification(opts: CreateNotificationOptions) {
  try {
    const recipient = await prisma.user.findUnique({
      where: { id: opts.userId },
      select: {
        email: true,
        preferredLocale: true,
        emailNotificationsEnabled: true,
        rewardsEmailNotificationsEnabled: true,
      },
    });

    const locale: AppLocale = normalizeLocale(recipient?.preferredLocale);
    const resolved = opts.template
      ? renderNotificationText(opts.template, locale)
      : { title: opts.title, message: opts.message };

    const notification = await prisma.notification.create({
      data: {
        userId: opts.userId,
        type: opts.type,
        title: resolved.title,
        message: resolved.message,
        relatedPickupRequestId: opts.relatedPickupRequestId,
      },
    });

    try {
      const io = getIO();
      const emitter = io.to(userRoomName(opts.userId)) as unknown as {
        emit: (event: string, payload: unknown) => void;
      };

      emitter.emit(NOTIFICATION_RECEIVED_EVENT, notification);
    } catch (socketError) {
      // Socket io might not be initialized in some contexts (e.g. tests)
      logger.debug({ err: socketError }, "Skipped real-time broadcast for notification");
    }

    const pushUrl =
      opts.url ?? resolveNotificationUrl(opts.type, opts.relatedPickupRequestId, opts.userRole);
    const pushTag = opts.relatedPickupRequestId
      ? `pickup-${opts.relatedPickupRequestId}`
      : `notif-${opts.type.toLowerCase()}`;

    void sendWebPushToUser(opts.userId, {
      title: resolved.title,
      body: resolved.message,
      url: pushUrl,
      tag: pushTag,
    });

    if (
      opts.emailPreference &&
      recipient?.email &&
      !recipient.email.endsWith(DELETED_EMAIL_SUFFIX)
    ) {
      const isEnabled =
        opts.emailPreference === "securityAlways"
          ? true
          : opts.emailPreference === "emailNotificationsEnabled"
            ? recipient.emailNotificationsEnabled
            : recipient.rewardsEmailNotificationsEnabled;

      if (isEnabled) {
        void sendNotificationEmailAsync({
          to: recipient.email,
          userId: opts.userId,
          title: resolved.title,
          message: resolved.message,
          locale,
          preferenceField: opts.emailPreference,
        });
      }
    }

    return notification;
  } catch (error) {
    logger.error({ err: error, userId: opts.userId }, "Failed to create notification");
  }
}

async function sendNotificationEmailAsync(params: {
  to: string;
  userId: string;
  title: string;
  message: string;
  locale: AppLocale;
  preferenceField: EmailPreferenceField;
}): Promise<void> {
  try {
    const isSecurity = params.preferenceField === "securityAlways";
    const { subject, html, text } = buildNotificationEmail(
      params.title,
      params.message,
      params.locale,
      isSecurity,
    );
    await sendEmail({ to: params.to, subject, html, text });
    logger.info({ userId: params.userId, preferenceField: params.preferenceField }, "Sent notification email");
  } catch (err) {
    logger.error({ err, userId: params.userId }, "Failed to send notification email");
  }
}
