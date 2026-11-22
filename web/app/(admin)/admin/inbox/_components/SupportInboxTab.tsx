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
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";

interface SupportInboxTabProps {
  onCountsChanged?: () => void;
}

export function SupportInboxTab({ onCountsChanged }: SupportInboxTabProps) {
  const t = useTranslations("adminInbox.supportChat");
  const tCommon = useTranslations("common");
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
        className="flex flex-wrap items-center gap-2"
        role="search"
      >
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
          <input
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            placeholder={t("filters.searchPlaceholder")}
            aria-label={t("filters.searchPlaceholder")}
            className="h-10 w-full rounded-full border border-neutral-200 bg-white pl-9 pr-3 text-body-sm text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
          />
        </div>
        <FilterPillSelect
          label={t("filters.statusLabel")}
          value={statusFilter}
          options={statusOptions}
          onChange={(val) => setStatusFilter(val as "OPEN" | "RESOLVED" | "ALL")}
          active={statusFilter !== "OPEN"}
        />
        <button type="submit" className="sr-only">{t("filters.apply")}</button>
      </form>

      {(actionError || loadErrorMessage) && (
        <ErrorBanner>{actionError ?? loadErrorMessage}</ErrorBanner>
      )}

      {!isInitialLoading && threads.length === 0 && !selectedThreadId ? (
        <div className="flex items-start gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
          <Headset className="mt-0.5 h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
          <div>
            <p className="text-body-sm font-semibold text-neutral-800">{t("emptyThreadsTitle")}</p>
            <p className="text-caption text-neutral-500">{t("emptyThreadsDescription")}</p>
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Threads list */}
        <section
          className={cn(
            "lg:col-span-5 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm",
            selectedThreadId ? "hidden lg:block" : "block",
          )}
        >
          <h2 className="border-b border-neutral-100 px-5 py-3 text-body-sm font-semibold text-neutral-900">{t("threadsHeading")}</h2>

          {isInitialLoading ? (
            <div className="px-5 py-6 text-body-sm text-neutral-500">{t("loadingThreads")}</div>
          ) : threads.length === 0 ? (
            <div className="p-10 text-center flex flex-col items-center">
              <Headset className="h-10 w-10 text-neutral-400 mb-3" aria-hidden="true" />
              <p className="text-body-sm font-semibold text-neutral-900">{t("emptyThreadsTitle")}</p>
              <p className="text-caption text-neutral-600 mt-1">{t("emptyThreadsDescription")}</p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100 max-h-[560px] overflow-y-auto">
              {threads.map((thread) => {
                const isSelected = thread.id === selectedThreadId;
                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => void openThread(thread.id)}
                    className={cn(
                      "flex w-full flex-col gap-0.5 px-5 py-3 text-left transition-colors hover:bg-[#FAFCFB]",
                      isSelected && "bg-[#F4FBF7]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-body-sm font-semibold text-neutral-900">
                        {thread.user.fullName}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {thread.unreadByAdmin > 0 && (
                          <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-error-700 px-1.5 text-caption font-bold text-white">
                            {thread.unreadByAdmin}
                          </span>
                        )}
                        <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", thread.status === "OPEN" ? "bg-warning-50 text-warning-700" : "bg-[#EAF7F0] text-[#147D64]")}>
                          {thread.status === "OPEN" ? t("statusOpen") : t("statusResolved")}
                        </span>
                      </div>
                    </div>

                    <p className="text-caption text-neutral-600 truncate">
                      {thread.user.role === "COLLECTOR" ? t("roleCollector") : t("roleHousehold")}
                      {thread.user.phone ? ` · ${thread.user.phone}` : ""}
                    </p>

                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-caption text-neutral-700">
                        {thread.lastMessagePreview || t("noPreview")}
                      </p>
                      <span className="shrink-0 text-caption text-neutral-500">
                        {formatTimestamp(thread.lastMessageAt)}
                      </span>
                    </div>
                  </button>
                );
              })}

              {hasMoreThreads && (
                <div className="flex justify-center py-2">
                  <button
                    type="button"
                    onClick={loadMoreThreads}
                    disabled={isLoadingMoreThreads}
                    className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7] disabled:opacity-60"
                  >
                    {isLoadingMoreThreads ? tCommon("loadingMore") : tCommon("showMore")}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Active conversation */}
        <section
          className={cn(
            "lg:col-span-7 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm",
            !selectedThreadId ? "hidden lg:flex lg:flex-col" : "flex flex-col",
          )}
        >
          {!selectedThreadId || !activeThread ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center p-8 text-center">
              <Headset className="mb-2 h-6 w-6 text-neutral-300" aria-hidden="true" />
              <p className="text-body-sm font-semibold text-neutral-800">{t("selectThreadTitle")}</p>
              <p className="mt-0.5 max-w-sm text-caption text-neutral-500">
                {t("selectThreadDescription")}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 px-5 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedThreadId(null);
                      setActiveThread(null);
                    }}
                    className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-700"
                    aria-label={t("backToThreads")}
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-body-sm font-semibold text-neutral-900">
                        {activeThread.user.fullName}
                      </h3>
                      <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", activeThread.status === "OPEN" ? "bg-warning-50 text-warning-700" : "bg-[#EAF7F0] text-[#147D64]")}>
                        {activeThread.status === "OPEN" ? t("statusOpen") : t("statusResolved")}
                      </span>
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
                      className="inline-flex min-h-[36px] items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50"
                    >
                      <Phone className="h-4 w-4 text-[#147D64]" aria-hidden="true" />
                      <span>{activeThread.user.phone}</span>
                    </a>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={isUpdatingStatus}
                    className="min-h-[36px] gap-2 rounded-full bg-white"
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
                      className="min-h-[32px] rounded-full px-3 text-caption font-semibold text-[#147D64] hover:bg-[#F4FBF7] disabled:opacity-50"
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
                              ? "rounded-br-sm bg-[#147D64] text-white"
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
                className="flex items-center gap-2 border-t border-neutral-100 p-3"
              >
                <input
                  type="text"
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  maxLength={1500}
                  disabled={isSending}
                  placeholder={t("replyPlaceholder")}
                  aria-label={t("replyPlaceholder")}
                  className="h-10 flex-1 rounded-full border border-neutral-200 bg-white px-4 text-body-sm text-neutral-900 focus:border-[#147D64] focus:outline-none"
                />
                <Button
                  type="submit"
                  disabled={!replyDraft.trim() || isSending}
                  aria-label={t("send")}
                  className="h-10 w-10 shrink-0 rounded-full bg-[#147D64] p-0 text-white hover:bg-[#0F6550]"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </Button>
              </form>
            </>
          )}
        </section>
      </div>
      )}
    </div>
  );
}
