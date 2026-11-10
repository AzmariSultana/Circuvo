"use client";

import * as React from "react";
import { ArrowLeft, CheckCircle2, Headset, Phone, RotateCcw, Search, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  getAdminSupportThreadMessages,
  getAdminSupportThreads,
  markAdminSupportThreadRead,
  sendAdminSupportMessage,
  updateAdminSupportThreadStatus,
  type AdminSupportThread,
  type SupportMessage,
  type SupportThreadStatus,
} from "@/lib/api/support";
import { resolveApiError } from "@/lib/apiError";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import {
  getTrackingSocket,
  SUPPORT_MESSAGE_EVENT,
  SUPPORT_THREAD_UPDATED_EVENT,
  type SupportMessageEventPayload,
  type SupportThreadUpdatedEventPayload,
} from "@/lib/socket";
import { getSupportHotlineHref } from "@/lib/support";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { Input } from "@/components/Input";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { StatusPill } from "@/components/StatusPill";

interface SupportInboxTabProps {
  onCountsChanged?: () => void;
}

export function SupportInboxTab({ onCountsChanged }: SupportInboxTabProps) {
  const t = useTranslations("adminInbox.supportChat");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const timeLocale = locale === "bn" ? "bn-BD" : "en-US";

  const [statusFilter, setStatusFilter] = React.useState<"OPEN" | "RESOLVED" | "ALL">("OPEN");
  const [searchDraft, setSearchDraft] = React.useState("");
  const [search, setSearch] = React.useState("");

  const [selectedThreadId, setSelectedThreadId] = React.useState<string | null>(null);
  const [activeThread, setActiveThread] = React.useState<AdminSupportThread | null>(null);
  const [messages, setMessages] = React.useState<SupportMessage[]>([]);
  const [messagesCursor, setMessagesCursor] = React.useState<string | null>(null);
  const [isMessagesLoading, setIsMessagesLoading] = React.useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = React.useState(false);

  const [replyDraft, setReplyDraft] = React.useState("");
  const [isSending, setIsSending] = React.useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);

  const messagesScrollRef = React.useRef<HTMLDivElement>(null);
  const autoScrollRef = React.useRef(true);

  const fetchThreadsPage = React.useCallback(
    (cursor: string | undefined) =>
      getAdminSupportThreads({
        cursor,
        limit: 25,
        status: statusFilter,
        search: search || undefined,
      }),
    [statusFilter, search],
  );

  const {
    items: threads,
    setItems: setThreads,
    isInitialLoading,
    isLoading: isLoadingMoreThreads,
    hasMore: hasMoreThreads,
    loadMore: loadMoreThreads,
    error: threadsLoadError,
  } = useCursorPagination(fetchThreadsPage, { refreshOnFocus: true });

  const upsertThreadInList = React.useCallback(
    (updated: AdminSupportThread) => {
      setThreads((prev) => {
        const matchesStatus = statusFilter === "ALL" || updated.status === statusFilter;
        const filtered = prev.filter((item) => item.id !== updated.id);
        if (!matchesStatus) return filtered;
        return [updated, ...filtered].sort(
          (a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime(),
        );
      });
    },
    [setThreads, statusFilter],
  );

  const openThread = React.useCallback(
    async (threadId: string) => {
      setSelectedThreadId(threadId);
      setIsMessagesLoading(true);
      setActionError(null);
      autoScrollRef.current = true;

      try {
        const res = await getAdminSupportThreadMessages(threadId);
        setActiveThread(res.thread);
        setMessages(res.messages);
        setMessagesCursor(res.nextCursor);

        if (res.thread.unreadByAdmin > 0) {
          const readRes = await markAdminSupportThreadRead(threadId);
          setActiveThread(readRes.thread);
          upsertThreadInList(readRes.thread);
          onCountsChanged?.();
        }
      } catch (err: unknown) {
        setActionError(resolveApiError(err, tErrors, tFields, t("errors.loadMessagesFailed")));
      } finally {
        setIsMessagesLoading(false);
      }
    },
    [onCountsChanged, t, tErrors, tFields, upsertThreadInList],
  );

  React.useEffect(() => {
    const socket = getTrackingSocket();

    const handleSupportMessage = (payload: SupportMessageEventPayload) => {
      if (payload.thread) {
        upsertThreadInList(payload.thread);
      }

      if (payload.threadId === selectedThreadId) {
        autoScrollRef.current = true;
        setMessages((prev) => {
          if (prev.some((m) => m.id === payload.message.id)) return prev;
          return [...prev, payload.message];
        });
        if (payload.thread) {
          setActiveThread(payload.thread);
        }
        if (payload.message.senderRole !== "ADMIN") {
          void markAdminSupportThreadRead(payload.threadId)
            .then((res) => {
              setActiveThread(res.thread);
              upsertThreadInList(res.thread);
              onCountsChanged?.();
            })
            .catch(() => undefined);
        }
      } else {
        onCountsChanged?.();
      }
    };

    const handleThreadUpdated = (payload: SupportThreadUpdatedEventPayload) => {
      upsertThreadInList(payload.thread);
      if (payload.thread.id === selectedThreadId) {
        setActiveThread(payload.thread);
      }
      onCountsChanged?.();
    };

    socket.on(SUPPORT_MESSAGE_EVENT, handleSupportMessage);
    socket.on(SUPPORT_THREAD_UPDATED_EVENT, handleThreadUpdated);

    return () => {
      socket.off(SUPPORT_MESSAGE_EVENT, handleSupportMessage);
      socket.off(SUPPORT_THREAD_UPDATED_EVENT, handleThreadUpdated);
    };
  }, [selectedThreadId, upsertThreadInList, onCountsChanged]);

  React.useEffect(() => {
    if (!autoScrollRef.current || !messagesScrollRef.current) return;
    messagesScrollRef.current.scrollTop = messagesScrollRef.current.scrollHeight;
  }, [messages, isMessagesLoading]);

  const handleLoadOlder = async () => {
    if (!selectedThreadId || !messagesCursor || isLoadingOlder) return;
    autoScrollRef.current = false;
    setIsLoadingOlder(true);
    try {
      const res = await getAdminSupportThreadMessages(selectedThreadId, { cursor: messagesCursor });
      setMessagesCursor(res.nextCursor);
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...res.messages.filter((m) => !seen.has(m.id)), ...prev];
      });
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("errors.loadMessagesFailed")));
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThreadId || !replyDraft.trim() || isSending) return;

    setIsSending(true);
    setActionError(null);
    autoScrollRef.current = true;

    try {
      const res = await sendAdminSupportMessage(selectedThreadId, replyDraft.trim());
      setActiveThread(res.thread);
      upsertThreadInList(res.thread);
      setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      setReplyDraft("");
      onCountsChanged?.();
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("errors.sendFailed")));
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleStatus = async (nextStatus: SupportThreadStatus) => {
    if (!selectedThreadId || isUpdatingStatus) return;
    setIsUpdatingStatus(true);
    setActionError(null);

    try {
      const res = await updateAdminSupportThreadStatus(selectedThreadId, nextStatus);
      setActiveThread(res.thread);
      upsertThreadInList(res.thread);
      onCountsChanged?.();
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("errors.statusFailed")));
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const formatTimestamp = (iso: string) =>
    new Intl.DateTimeFormat(timeLocale, {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));

  const statusOptions = [
    { value: "OPEN", label: t("filters.open") },
    { value: "RESOLVED", label: t("filters.resolved") },
    { value: "ALL", label: t("filters.all") },
  ];

  const loadErrorMessage = threadsLoadError
    ? resolveApiError(threadsLoadError, tErrors, tFields, t("errors.loadThreadsFailed"))
    : null;

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(searchDraft.trim());
        }}
        className="flex flex-wrap items-center gap-3"
      >
        <Input
          value={searchDraft}
          onChange={(e) => setSearchDraft(e.target.value)}
          placeholder={t("filters.searchPlaceholder")}
          aria-label={t("filters.searchPlaceholder")}
          icon={<Search className="h-4 w-4 text-neutral-400" />}
          wrapperClassName="min-w-[220px] flex-1 max-w-md"
          className="min-h-[48px]"
        />
        <FilterPillSelect
          label={t("filters.statusLabel")}
          value={statusFilter}
          options={statusOptions}
          onChange={(val) => setStatusFilter(val as "OPEN" | "RESOLVED" | "ALL")}
          active={statusFilter !== "OPEN"}
        />
        <Button type="submit" variant="secondary" className="min-h-[48px] bg-white">
          {t("filters.apply")}
        </Button>
      </form>

      {(actionError || loadErrorMessage) && (
        <ErrorBanner>{actionError ?? loadErrorMessage}</ErrorBanner>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Threads list */}
        <Card
          className={cn(
            "lg:col-span-5 p-0 overflow-hidden border border-neutral-200 bg-white shadow-none",
            selectedThreadId ? "hidden lg:block" : "block",
          )}
        >
          <div className="border-b border-neutral-200 bg-neutral-50 px-4 py-3">
            <h2 className="text-body-sm font-bold text-neutral-900">{t("threadsHeading")}</h2>
          </div>

          {isInitialLoading ? (
            <div className="p-8 text-center text-body-sm text-neutral-600">{t("loadingThreads")}</div>
          ) : threads.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center">
              <Headset className="h-10 w-10 text-neutral-400 mb-3" aria-hidden="true" />
              <p className="text-body-sm font-semibold text-neutral-900">{t("emptyThreadsTitle")}</p>
              <p className="text-caption text-neutral-600 mt-1">{t("emptyThreadsDescription")}</p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 max-h-[560px] overflow-y-auto">
              {threads.map((thread) => {
                const isSelected = thread.id === selectedThreadId;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => void openThread(thread.id)}
                    className={cn(
                      "w-full text-left px-4 py-3 min-h-[72px] transition-colors hover:bg-neutral-50 flex flex-col gap-1",
                      isSelected && "bg-role-admin-50",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-body-sm font-bold text-neutral-900 truncate">
                        {thread.user.fullName}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {thread.unreadByAdmin > 0 && (
                          <span className="inline-flex min-w-[24px] items-center justify-center rounded-full bg-error-500 px-2 py-0 text-caption font-bold text-white">
                            {thread.unreadByAdmin}
                          </span>
                        )}
                        <StatusPill tone={thread.status === "OPEN" ? "warning" : "success"}>
                          {thread.status === "OPEN" ? t("statusOpen") : t("statusResolved")}
                        </StatusPill>
                      </div>
                    </div>

                    <p className="text-caption text-neutral-600 truncate">
                      {thread.user.role === "COLLECTOR" ? t("roleCollector") : t("roleHousehold")}
                      {thread.user.phone ? ` · ${thread.user.phone}` : ""}
                    </p>

                    <div className="flex items-center justify-between gap-2">
                      <p className="text-body-sm text-neutral-700 truncate">
                        {thread.lastMessagePreview || t("noPreview")}
                      </p>
                      <span className="text-caption text-neutral-500 shrink-0 font-data">
                        {formatTimestamp(thread.lastMessageAt)}
                      </span>
                    </div>
                  </button>
                );
              })}

              {hasMoreThreads && (
                <div className="p-3 flex justify-center">
                  <LoadMoreButton
                    hasMore={hasMoreThreads}
                    isLoading={isLoadingMoreThreads}
                    onClick={loadMoreThreads}
                  />
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Active conversation */}
        <Card
          className={cn(
            "lg:col-span-7 p-0 overflow-hidden border border-neutral-200 bg-white shadow-none",
            !selectedThreadId ? "hidden lg:flex lg:flex-col" : "flex flex-col",
          )}
        >
          {!selectedThreadId || !activeThread ? (
            <div className="h-[560px] flex flex-col items-center justify-center p-8 text-center">
              <Headset className="h-12 w-12 text-neutral-400 mb-3" aria-hidden="true" />
              <p className="text-body font-semibold text-neutral-900">{t("selectThreadTitle")}</p>
              <p className="text-body-sm text-neutral-600 mt-1 max-w-sm">
                {t("selectThreadDescription")}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50 px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedThreadId(null);
                      setActiveThread(null);
                    }}
                    className="lg:hidden inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-md border border-neutral-300 bg-white text-neutral-800"
                    aria-label={t("backToThreads")}
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-body font-bold text-neutral-900 truncate">
                        {activeThread.user.fullName}
                      </h3>
                      <StatusPill tone={activeThread.status === "OPEN" ? "warning" : "success"}>
                        {activeThread.status === "OPEN" ? t("statusOpen") : t("statusResolved")}
                      </StatusPill>
                    </div>
                    <p className="text-caption text-neutral-600 truncate">
                      {activeThread.user.role === "COLLECTOR" ? t("roleCollector") : t("roleHousehold")} ·{" "}
                      {activeThread.user.email}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {activeThread.user.phone && (
                    <a
                      href={getSupportHotlineHref(activeThread.user.phone)}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-neutral-300 bg-white px-3 text-caption font-semibold text-neutral-800 hover:bg-neutral-50"
                    >
                      <Phone className="h-4 w-4 text-primary-700" aria-hidden="true" />
                      <span className="font-data">{activeThread.user.phone}</span>
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isUpdatingStatus}
                    className="min-h-[48px] bg-white gap-2"
                    onClick={() =>
                      void handleToggleStatus(
                        activeThread.status === "OPEN" ? "RESOLVED" : "OPEN",
                      )
                    }
                  >
                    {activeThread.status === "OPEN" ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-success-700" aria-hidden="true" />
                        <span>{t("markResolved")}</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="h-4 w-4 text-warning-700" aria-hidden="true" />
                        <span>{t("reopenThread")}</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div
                ref={messagesScrollRef}
                className="flex h-[400px] flex-col gap-3 overflow-y-auto bg-white p-4"
              >
                {messagesCursor && (
                  <div className="flex justify-center pb-2">
                    <button
                      type="button"
                      disabled={isLoadingOlder}
                      onClick={() => void handleLoadOlder()}
                      className="min-h-[48px] rounded-md border border-neutral-300 bg-white px-4 text-caption font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50"
                    >
                      {isLoadingOlder ? t("loadingMessages") : t("loadOlder")}
                    </button>
                  </div>
                )}

                {isMessagesLoading ? (
                  <div className="flex h-full items-center justify-center text-body-sm text-neutral-600">
                    {t("loadingMessages")}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-body-sm text-neutral-600">
                    {t("noMessages")}
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isAdmin = msg.senderRole === "ADMIN";
                    return (
                      <div
                        key={msg.id}
                        className={cn("flex flex-col", isAdmin ? "items-end" : "items-start")}
                      >
                        <span className="mb-1 px-1 text-caption font-medium text-neutral-600">
                          {isAdmin ? t("adminReplyLabel") : activeThread.user.fullName}
                        </span>
                        <div
                          className={cn(
                            "max-w-[80%] rounded-2xl px-4 py-3 text-body-sm leading-snug break-words whitespace-pre-wrap",
                            isAdmin
                              ? "rounded-br-sm bg-role-admin-700 text-white"
                              : "rounded-bl-sm bg-neutral-100 text-neutral-900",
                          )}
                        >
                          {msg.content}
                        </div>
                        <span className="mt-1 px-1 text-caption text-neutral-500">
                          {formatTimestamp(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={(e) => void handleSendReply(e)}
                className="flex items-center gap-2 border-t border-neutral-200 bg-neutral-50 p-3"
              >
                <input
                  type="text"
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  maxLength={1500}
                  disabled={isSending}
                  placeholder={t("replyPlaceholder")}
                  aria-label={t("replyPlaceholder")}
                  className="min-h-[48px] flex-1 rounded-full border border-neutral-300 bg-white px-4 text-body-sm text-neutral-900 focus:border-role-admin-700 focus:outline-none"
                />
                <Button
                  type="submit"
                  disabled={!replyDraft.trim() || isSending}
                  aria-label={t("send")}
                  className="min-h-[48px] min-w-[48px] rounded-full bg-role-admin-700 hover:bg-role-admin-900 text-white px-4 shrink-0"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </Button>
              </form>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
