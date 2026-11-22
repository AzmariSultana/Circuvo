import { Prisma, type Notification } from "@prisma/client";
import { renderNotificationText, type ServerNotificationTemplate } from "./serverI18n";

/** The same notification's title and message in both languages. */
export type NotificationTexts = { bn: { title: string; message: string }; en: { title: string; message: string } };

/** What the API and the live socket send: the stored text plus, when known, both language versions. */
export type NotificationForClient = Omit<Notification, "template"> & { texts?: NotificationTexts };

/**
 * Both language versions of a notification built from a template, so the web app shows it in whatever
 * language the viewer has chosen (and switches instantly). Older notifications saved before templates
 * were stored have no template; they keep the text they were sent with.
 */
export function withTexts(notification: Notification | (Omit<Notification, "template"> & { template?: unknown })): NotificationForClient {
  const { template, ...rest } = notification as Notification;
  if (!template || typeof template !== "object" || !("kind" in (template as object))) return rest;
  try {
    const t = template as unknown as ServerNotificationTemplate;
    return { ...rest, texts: { bn: renderNotificationText(t, "bn"), en: renderNotificationText(t, "en") } };
  } catch {
    // An unknown or outdated template shape: fall back to the stored text.
    return rest;
  }
}

/**
 * True when the database doesn't have the `template` column yet (the migration runs on the next deploy).
 * Callers then retry without it, so notifications keep working in between.
 */
export function isMissingTemplateColumn(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2022") return true;
  const message = error instanceof Error ? error.message : "";
  return /template/.test(message) && /does not exist|Unknown (arg|field)|column/i.test(message);
}
