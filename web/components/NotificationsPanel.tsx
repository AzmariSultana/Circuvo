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
        className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#DFECE5] bg-[#F7FCF9] hover:border-[#B6E2CC] hover:bg-[#EFF9F4] focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors"
        aria-label={t('title')}
      >
        <Icon icon={Bell} size="sm" className="text-[#152822]" />
        {unreadCount > 0 && (
          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-error-500 ring-2 ring-white" aria-hidden />
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-4 sm:inset-x-auto sm:absolute sm:right-0 top-16 sm:top-12 z-50 w-auto sm:w-[32rem] max-h-[28rem] h-[24rem] overflow-hidden rounded-xl bg-white shadow-xl border border-neutral-200 flex flex-col">
          <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 bg-neutral-50">
            <h3 className="text-h4 text-neutral-900 font-semibold">{t('title')}</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="min-h-[48px] px-2 text-body-sm text-primary-700 hover:text-primary-800 font-semibold transition-colors rounded-md"
              >
                {t('markAllAsRead')}
              </button>
            )}
          </div>

          <PushNotificationToggle variant="compact" />

          <div className="flex-1 overflow-y-auto">
            {isInitialLoading ? (
              <div className="px-4 py-8 text-center text-body-sm text-neutral-600">{t('loading')}</div>
            ) : notifications.length === 0 ? (
              <div className="px-4 py-12 flex flex-col items-center justify-center text-center">
                <div className="h-12 w-12 rounded-full bg-neutral-100 flex items-center justify-center mb-3">
                  <Icon icon={Bell} size="md" className="text-neutral-600" />
                </div>
                <p className="text-body font-medium text-neutral-900">{t('allCaughtUp')}</p>
                <p className="text-body-sm text-neutral-600 mt-1">{t('checkBackLater')}</p>
              </div>
            ) : (
              <ul className="divide-y divide-neutral-200">
                {notifications.map((notification) => {
                  const isSecurityAlert = notification.type === "SECURITY_ALERT";
                  return (
                    <li
                      key={notification.id}
                      className={`group flex items-start gap-4 p-4 transition-colors hover:bg-neutral-50 ${
                        isSecurityAlert
                          ? notification.isRead
                            ? "bg-amber-50/40"
                            : "bg-warning-50 border-l-4 border-l-warning-500"
                          : notification.isRead
                            ? "bg-white"
                            : "bg-primary-50"
                      }`}
                    >
                      <div className="mt-1 flex-shrink-0">
                        {isSecurityAlert ? (
                          <Icon icon={ShieldAlert} size="sm" className="text-warning-700" />
                        ) : !notification.isRead ? (
                          <div className="h-2 w-2 rounded-full bg-primary-700 mt-1.5" />
                        ) : (
                          <Icon icon={Check} size="sm" className="text-neutral-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-body-sm ${!notification.isRead ? "font-semibold text-neutral-900" : "font-medium text-neutral-700"}`}>
                          {notification.title}
                        </p>
                        <p className="mt-1 text-body-sm text-neutral-600 leading-snug break-words">
                          {notification.message}
                        </p>
                        <p className="mt-2 text-body-sm font-medium text-neutral-600">
                          {dateFmt.format(new Date(notification.createdAt))}
                        </p>
                      </div>

                      {!notification.isRead && (
                        <button
                          type="button"
                          onClick={(e) => void handleMarkAsRead(notification.id, e)}
                          className="min-h-[48px] min-w-[48px] flex items-center justify-center shrink-0 hover:bg-neutral-200 rounded-md text-neutral-700 transition-colors"
                          title={t('markAsRead')}
                          aria-label={t('markAsRead')}
                        >
                          <Icon icon={Check} size="sm" />
                        </button>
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
