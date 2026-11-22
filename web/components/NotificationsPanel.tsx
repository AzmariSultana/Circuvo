"use client";

import * as React from "react";
import { Bell, Check, ShieldAlert } from "lucide-react";
import { Icon } from "@/components/Icon";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { PushNotificationToggle } from "@/components/PushNotificationToggle";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { NOTIFICATION_RECEIVED_EVENT, getTrackingSocket } from "@/lib/socket";
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  notificationText,
  type Notification,
} from "@/lib/api/notifications";
import { useLocale, useTranslations } from "next-intl";

export function NotificationsPanel() {
  const t = useTranslations("notifications.panel");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const dateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Dhaka",
      }),
    [intlLocale],
  );

  const [isOpen, setIsOpen] = React.useState(false);
  const [serverUnreadCount, setServerUnreadCount] = React.useState<number | null>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const seenIdsRef = React.useRef<Set<string>>(new Set());

  const fetchPage = React.useCallback(async (cursor: string | undefined) => {
    const res = await getNotifications({ cursor });
    if (!cursor) {
      seenIdsRef.current = new Set(res.items.map((n) => n.id));
      if (typeof res.unreadCount === "number") {
        setServerUnreadCount(res.unreadCount);
      }
    } else {
      for (const n of res.items) {
        seenIdsRef.current.add(n.id);
      }
    }
    return res;
  }, []);

  const {
    items: notifications,
    setItems: setNotifications,
    isInitialLoading,
    isLoading,
    hasMore,
    loadMore,
  } = useCursorPagination(fetchPage);

  const unreadCount = serverUnreadCount ?? notifications.filter((n) => !n.isRead).length;

  React.useEffect(() => {
    // Listen for new notifications
    const socket = getTrackingSocket();

    const handleNewNotification = (notification: Notification) => {
      if (seenIdsRef.current.has(notification.id)) return;
      seenIdsRef.current.add(notification.id);
      setNotifications((prev) =>
        prev.some((n) => n.id === notification.id) ? prev : [notification, ...prev],
      );
      if (!notification.isRead) {
        setServerUnreadCount((prev) => (prev !== null ? prev + 1 : 1));
      }
    };

    socket.on(NOTIFICATION_RECEIVED_EVENT, handleNewNotification);

    return () => {
      socket.off(NOTIFICATION_RECEIVED_EVENT, handleNewNotification);
    };
  }, [setNotifications]);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleMarkAsRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = notifications.find((n) => n.id === id);
    const wasUnread = target ? !target.isRead : false;
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    if (wasUnread) {
      setServerUnreadCount((prev) => (prev !== null ? Math.max(0, prev - 1) : null));
    }
    try {
      await markNotificationAsRead(id);
    } catch (err) {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: false } : n)));
      if (wasUnread) {
        setServerUnreadCount((prev) => (prev !== null ? prev + 1 : null));
      }
      console.error(err);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0) return;
    const prevNotifications = notifications;
    const prevUnreadCount = serverUnreadCount;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setServerUnreadCount(0);
    try {
      await markAllNotificationsAsRead();
    } catch (err) {
      setNotifications(prevNotifications);
      setServerUnreadCount(prevUnreadCount);
      console.error(err);
    }
  };

  return (
    <div className="relative shrink-0" ref={panelRef}>
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 ${
          isOpen ? "border-[#B6E2CC] bg-[#EAF7F0]" : "border-[#DFECE5] bg-[#F7FCF9] hover:border-[#B6E2CC] hover:bg-[#EFF9F4]"
        }`}
        aria-label={t('title')}
        aria-expanded={isOpen}
      >
        <Icon icon={Bell} size="sm" className="text-[#152822]" />
        {unreadCount > 0 && (
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-error-500 ring-2 ring-white" aria-hidden />
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-4 top-16 z-50 flex max-h-[min(32rem,calc(100svh-6rem))] w-auto flex-col overflow-hidden rounded-2xl border border-[#DFECE5] bg-white shadow-[0_16px_40px_-12px_rgba(15,60,45,0.22)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[26rem]">
          <div className="flex items-center justify-between gap-3 border-b border-neutral-100 px-4 py-3">
            <h3 className="flex items-center gap-2 text-body !font-semibold text-neutral-900">
              {t("title")}
              {unreadCount > 0 && (
                <span className="rounded-full bg-[#EAF7F0] px-2 py-0.5 font-data text-caption font-semibold text-[#147D64]">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="min-h-[36px] rounded-full px-3 text-caption font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
              >
                {t("markAllAsRead")}
              </button>
            )}
          </div>

          <PushNotificationToggle variant="compact" />

          <div className="flex-1 overflow-y-auto">
            {isInitialLoading ? (
              <div className="px-4 py-8 text-center text-body-sm text-neutral-600">{t("loading")}</div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
                <span className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-[#F4FBF7]">
                  <Icon icon={Bell} size="sm" className="text-[#147D64]" />
                </span>
                <p className="text-body-sm font-semibold text-neutral-900">{t("allCaughtUp")}</p>
                <p className="mt-0.5 text-caption text-neutral-500">{t("checkBackLater")}</p>
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {notifications.map((notification) => {
                  const isSecurityAlert = notification.type === "SECURITY_ALERT";
                  const unread = !notification.isRead;
                  const text = notificationText(notification, locale);
                  return (
                    <li
                      key={notification.id}
                      className="group flex items-start gap-3 bg-white px-4 py-3 transition-colors hover:bg-[#F8FCFA]"
                    >
                      {/* one small icon per type, the same size for every row */}
                      <span
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          isSecurityAlert ? "bg-warning-50 text-warning-700" : "bg-[#EAF7F0] text-[#147D64]"
                        }`}
                        aria-hidden="true"
                      >
                        <Icon icon={isSecurityAlert ? ShieldAlert : Bell} size="sm" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-body-sm leading-snug ${
                            unread ? "font-semibold text-neutral-900" : "font-medium text-neutral-700"
                          }`}
                        >
                          {text.title}
                        </p>
                        <p className="mt-0.5 line-clamp-2 break-words text-caption leading-snug text-neutral-600">
                          {text.message}
                        </p>
                        <p className="mt-1 text-caption text-neutral-400">
                          {dateFmt.format(new Date(notification.createdAt))}
                        </p>
                      </div>

                      {unread ? (
                        <button
                          type="button"
                          onClick={(e) => void handleMarkAsRead(notification.id, e)}
                          className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-[#EAF7F0] hover:text-[#147D64]"
                          title={t("markAsRead")}
                          aria-label={t("markAsRead")}
                        >
                          <span className="absolute h-2 w-2 rounded-full bg-[#147D64] transition-opacity group-hover:opacity-0" aria-hidden="true" />
                          <Icon icon={Check} size="sm" className="opacity-0 transition-opacity group-hover:opacity-100" />
                        </button>
                      ) : (
                        <span className="h-8 w-8 shrink-0" aria-hidden="true" />
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {hasMore && (
              <div className="flex justify-center py-3">
                <LoadMoreButton hasMore={hasMore} isLoading={isLoading} onClick={loadMore} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
