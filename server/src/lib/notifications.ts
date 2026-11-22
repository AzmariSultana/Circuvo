import type { NotificationType, Prisma, Role } from "@prisma/client";
import { prisma } from "./prisma";
import { getIO, userRoomName } from "../realtime/socket";
import { logger } from "./logger";
import { resolveNotificationUrl, sendWebPushToUser } from "./webPush";
import {
  normalizeLocale,
  renderNotificationText,
  type AppLocale,
  type ServerNotificationTemplate,
} from "./serverI18n";
import { isMissingTemplateColumn, withTexts } from "./notificationText";
import { buildAccountMessageEmail, sendEmail } from "./mailer";

export const NOTIFICATION_RECEIVED_EVENT = "notification:received";



interface BaseCreateNotificationOptions {
  userId: string;
  type: NotificationType;
  relatedPickupRequestId?: string;
  url?: string;
  userRole?: Role;
  /** Also email it (account decisions only: approval, rejection, suspension). */
  email?: boolean;
}

export type CreateNotificationOptions = BaseCreateNotificationOptions &
  (
    | { template: ServerNotificationTemplate; title?: never; message?: never }
    | { template?: never; title: string; message: string }
  );

/**
 * In-app notification (panel + live socket) and a web push. Email only when `email` is set,
 * for account decisions (a banned or locked account may not see the in-app panel).
 */
export async function createNotification(opts: CreateNotificationOptions) {
  try {
    const recipient = await prisma.user.findUnique({
      where: { id: opts.userId },
      select: { preferredLocale: true, email: true, fullName: true },
    });

    const locale: AppLocale = normalizeLocale(recipient?.preferredLocale);
    const resolved = opts.template
      ? renderNotificationText(opts.template, locale)
      : { title: opts.title, message: opts.message };

    const data = {
      userId: opts.userId,
      type: opts.type,
      title: resolved.title,
      message: resolved.message,
      relatedPickupRequestId: opts.relatedPickupRequestId,
    };
    // Keep the template so the app can show this notification in either language later.
    const notification = await prisma.notification
      .create({
        data: opts.template ? { ...data, template: opts.template as unknown as Prisma.InputJsonValue } : data,
      })
      .catch((error: unknown) => {
        if (opts.template && isMissingTemplateColumn(error)) return prisma.notification.create({ data });
        throw error;
      });

    try {
      const io = getIO();
      const emitter = io.to(userRoomName(opts.userId)) as unknown as {
        emit: (event: string, payload: unknown) => void;
      };

      emitter.emit(NOTIFICATION_RECEIVED_EVENT, withTexts(notification));
    } catch (socketError) {
      // Socket io might not be initialized in some contexts (e.g. tests)
      logger.debug({ err: socketError }, "Skipped real-time broadcast for notification");
    }

    const pushUrl =
      opts.url ?? resolveNotificationUrl(opts.type, opts.relatedPickupRequestId, opts.userRole);
    const pushTag = opts.relatedPickupRequestId
      ? `pickup-${opts.relatedPickupRequestId}`
      : `notif-${opts.type.toLowerCase()}`;

    if (opts.email && recipient?.email) {
      const mail = buildAccountMessageEmail(recipient.fullName, resolved.title, resolved.message, locale);
      void sendEmail({ to: recipient.email, ...mail }).catch((err: unknown) => {
        logger.error({ err, userId: opts.userId }, "Failed to send account email");
      });
    }

    void sendWebPushToUser(opts.userId, {
      title: resolved.title,
      body: resolved.message,
      url: pushUrl,
      tag: pushTag,
    });

    return withTexts(notification);
  } catch (error) {
    logger.error({ err: error, userId: opts.userId }, "Failed to create notification");
  }
}
