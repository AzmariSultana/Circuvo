"use client";

import * as React from "react";
import { Phone, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  getSupportThread,
  markSupportThreadRead,
  sendSupportMessage,
  type SupportMessage,
  type SupportThreadSummary,
} from "@/lib/api/support";
import { resolveApiError } from "@/lib/apiError";
import {
  getTrackingSocket,
  SUPPORT_MESSAGE_EVENT,
  SUPPORT_THREAD_UPDATED_EVENT,
  type SupportMessageEventPayload,
  type SupportThreadUpdatedEventPayload,
} from "@/lib/socket";
import { getSupportHotline, getSupportHotlineHref } from "@/lib/support";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { ErrorBanner } from "./ErrorBanner";

interface SupportChatPanelProps {
  variant?: "user" | "collector";
  showHotlineBanner?: boolean;
  onUnreadCleared?: () => void;
  className?: string;
}

export function SupportChatPanel({
  variant = "user",
  showHotlineBanner = true,
  onUnreadCleared,
  className,
}: SupportChatPanelProps) {
  const t = useTranslations("support");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const { user } = useAuth();

  const isCollector = variant === "collector";
  const timeLocale = locale === "bn" ? "bn-BD" : "en-US";

  const [hotline, setHotline] = React.useState<string>(() => getSupportHotline());
  const [thread, setThread] = React.useState<SupportThreadSummary | null>(null);
  const [messages, setMessages] = React.useState<SupportMessage[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isLoadingOlder, setIsLoadingOlder] = React.useState(false);
  const [isSending, setIsSending] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);

  const scrollRef = React.useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = React.useRef(true);

  const appendUniqueMessage = React.useCallback((incoming: SupportMessage) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === incoming.id)) return prev;
      return [...prev, incoming];
    });
  }, []);

  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;

    getSupportThread()
      .then((res) => {
        if (cancelled) return;
        if (res.hotline) setHotline(res.hotline);
        setThread(res.thread);
        setMessages(res.messages);
        setNextCursor(res.nextCursor);
        setError(null);
        if (res.thread && res.thread.unreadByUser > 0) {
          void markSupportThreadRead().then(() => onUnreadCleared?.()).catch(() => undefined);
        } else {
          onUnreadCleared?.();
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(resolveApiError(err, tErrors, tFields, t("errors.loadFailed")));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, onUnreadCleared, t, tErrors, tFields]);

  React.useEffect(() => {
    if (!user) return;
    const socket = getTrackingSocket();

    const handleSupportMessage = (payload: SupportMessageEventPayload) => {
      if (payload.thread && payload.thread.userId !== user.id) return;
      shouldAutoScrollRef.current = true;
      appendUniqueMessage(payload.message);
      if (payload.thread) {
        setThread(payload.thread);
      }
      if (payload.message.senderRole === "ADMIN") {
        void markSupportThreadRead().then(() => onUnreadCleared?.()).catch(() => undefined);
      }
    };

    const handleThreadUpdated = (payload: SupportThreadUpdatedEventPayload) => {
      if (payload.thread.userId !== user.id) return;
      setThread(payload.thread);
    };

    socket.on(SUPPORT_MESSAGE_EVENT, handleSupportMessage);
    socket.on(SUPPORT_THREAD_UPDATED_EVENT, handleThreadUpdated);

    return () => {
      socket.off(SUPPORT_MESSAGE_EVENT, handleSupportMessage);
      socket.off(SUPPORT_THREAD_UPDATED_EVENT, handleThreadUpdated);
    };
  }, [user, appendUniqueMessage, onUnreadCleared]);

  React.useEffect(() => {
    if (!shouldAutoScrollRef.current || !scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isLoading]);

  const handleLoadOlder = async () => {
    if (!nextCursor || isLoadingOlder) return;
    shouldAutoScrollRef.current = false;
    setIsLoadingOlder(true);
    try {
      const res = await getSupportThread({ cursor: nextCursor });
      setNextCursor(res.nextCursor);
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const older = res.messages.filter((m) => !seen.has(m.id));
        return [...older, ...prev];
      });
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("errors.loadFailed")));
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;

    setIsSending(true);
    setError(null);
    shouldAutoScrollRef.current = true;

    try {
      const res = await sendSupportMessage(trimmed);
      setThread(res.thread);
      appendUniqueMessage(res.message);
      setDraft("");
    } catch (err: unknown) {
      setError(resolveApiError(err, tErrors, tFields, t("errors.sendFailed")));
    } finally {
      setIsSending(false);
    }
  };

  const formatTime = (iso: string) =>
    new Intl.DateTimeFormat(timeLocale, {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));

  const hotlineHref = getSupportHotlineHref(hotline);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {showHotlineBanner && (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-2xl border px-4 py-2.5",
            isCollector
              ? "border-role-collector-500/30 bg-role-collector-50"
              : "border-primary-200 bg-primary-50",
          )}
        >
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={cn(
                "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white",
                isCollector ? "text-role-collector-700" : "text-[#147D64]",
              )}
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-caption font-medium text-neutral-600">{t("hotlineTitle")}</p>
              <p className="font-data text-body font-bold tabular-nums text-neutral-900">{hotline}</p>
            </div>
          </div>
          <a
            href={hotlineHref}
            className={cn(
              "inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-full px-4 text-body-sm font-semibold text-white transition-colors",
              isCollector
                ? "bg-role-collector-500 hover:bg-role-collector-700"
                : "bg-primary-700 hover:bg-primary-800",
            )}
          >
            <span>{t("callNow")}</span>
          </a>
        </div>
      )}

      {thread?.status === "RESOLVED" && (
        <div className="rounded-lg border border-success-500/40 bg-success-50 px-3 py-2 text-[14px] font-medium text-success-700">
          {t("resolvedBanner")}
        </div>
      )}

      <div className="flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        <div
          ref={scrollRef}
          className="flex h-[300px] flex-col gap-3 overflow-y-auto bg-white p-4 [@media(max-height:800px)]:h-[240px] [@media(max-height:700px)]:h-[190px]"
        >
          {nextCursor && (
            <div className="flex justify-center pb-2">
              <button
                type="button"
                disabled={isLoadingOlder}
                onClick={() => void handleLoadOlder()}
                className="min-h-[48px] rounded-md border border-neutral-300 bg-white px-4 text-[14px] font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
              >
                {isLoadingOlder ? t("loadingMessages") : t("loadOlder")}
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="flex h-full items-center justify-center text-[16px] text-neutral-600">
              {t("loadingMessages")}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center px-4">
              <p className="text-body-sm font-semibold text-neutral-900">{t("emptyTitle")}</p>
              <p className="mt-1 max-w-xs text-caption leading-relaxed text-neutral-500">{t("emptyDescription")}</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isSupportReply = msg.senderRole === "ADMIN";
              const isOwnMessage = !isSupportReply;

              return (
                <div
                  key={msg.id}
                  className={cn("flex flex-col", isOwnMessage ? "items-end" : "items-start")}
                >
                  <span className="mb-1 px-1 text-[14px] font-medium text-neutral-600">
                    {isSupportReply ? t("supportTeamLabel") : t("youLabel")}
                  </span>
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-4 py-3 text-[16px] leading-snug break-words whitespace-pre-wrap",
                      isOwnMessage
                        ? isCollector
                          ? "rounded-br-sm bg-role-collector-500 text-white"
                          : "rounded-br-sm bg-primary-700 text-white"
                        : "rounded-bl-sm bg-neutral-100 text-neutral-900",
                    )}
                  >
                    {msg.content}
                  </div>
                  <span className="mt-1 px-1 text-[14px] text-neutral-600">
                    {formatTime(msg.createdAt)}
                  </span>
                </div>
              );
            })
          )}
        </div>

        <div className="border-t border-neutral-100 bg-white p-2.5">
          {error && <ErrorBanner className="mb-3">{error}</ErrorBanner>}
          <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={1500}
              disabled={isSending}
              placeholder={t("inputPlaceholder")}
              aria-label={t("inputPlaceholder")}
              className="min-h-[44px] flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 text-body-sm text-neutral-900 placeholder:text-neutral-400 focus:border-primary-700 focus:bg-white focus:outline-none"
            />
            <Button
              type="submit"
              disabled={!draft.trim() || isSending}
              aria-label={t("send")}
              className={cn(
                "h-11 w-11 min-h-0 rounded-full p-0 shrink-0",
                isCollector && "bg-role-collector-500 hover:bg-role-collector-700 text-white border-0",
              )}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
