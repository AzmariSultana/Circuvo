"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Inbox, MessageSquare, RefreshCw, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  getAdminInbox,
  getAdminInboxCounts,
  getAllComplaints,
  reviewProfileUpdate,
  verifyCollector,
  type AdminInboxCashDisputeItem,
  type AdminInboxCounts,
  type AdminInboxItem,
  type AdminInboxWasteReviewItem,
  type InboxQueueKey,
  type InboxQueueTab,
} from "@/lib/api/admin";
import type { Complaint } from "@/lib/api/complaints";
import { resolveApiError } from "@/lib/apiError";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { cn } from "@/lib/utils";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { PageContainer } from "@/components/PageContainer";
import { portalType } from "@/components/portalType";
import { formatAdminNumber } from "../_lib/format";
import {
  CashDisputeModal,
  ComplaintStatusModal,
  PhotoPreviewModal,
  ProfileUpdateRejectModal,
  VerificationRejectModal,
  WasteReviewModal,
  type ProfileUpdateRejectTarget,
} from "./_components/InboxActionModals";
import {
  CashDisputeQueueCard,
  ComplaintQueueCard,
  ProfileUpdateQueueCard,
  VerificationQueueCard,
  WasteReviewQueueCard,
  type ComplaintCardRecord,
} from "./_components/InboxQueueCards";
import { SupportInboxTab } from "./_components/SupportInboxTab";

const QUEUE_TABS: readonly InboxQueueTab[] = [
  "ALL",
  "complaints",
  "cashDisputes",
  "wasteReviews",
  "verifications",
  "profileUpdates",
  "support",
];

function isValidQueueTab(val: string | null): val is InboxQueueTab {
  return Boolean(val && QUEUE_TABS.includes(val as InboxQueueTab));
}

function InboxContent() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const tInbox = useTranslations("adminInbox");
  const tCommon = useTranslations("common");
  const tComplaints = useTranslations("adminComplaints");
  const tCollectors = useTranslations("adminCollectors");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const rawQueue = searchParams.get("queue");
  const activeQueue: InboxQueueTab = isValidQueueTab(rawQueue) ? rawQueue : "ALL";
  const isSupportTab = activeQueue === "support";
  const isHistoryMode =
    activeQueue === "complaints" && searchParams.get("mode") === "history";

  const [counts, setCounts] = React.useState<AdminInboxCounts | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const successTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const [historySearchDraft, setHistorySearchDraft] = React.useState("");
  const [historySearch, setHistorySearch] = React.useState("");
  const [historyStatus, setHistoryStatus] = React.useState("ALL");

  const [editingComplaint, setEditingComplaint] = React.useState<ComplaintCardRecord | null>(null);
  const [resolvingDispute, setResolvingDispute] = React.useState<
    AdminInboxCashDisputeItem["data"] | null
  >(null);
  const [reviewingWaste, setReviewingWaste] = React.useState<
    AdminInboxWasteReviewItem["data"] | null
  >(null);
  const [rejectingCollector, setRejectingCollector] = React.useState<{
    userId: string;
    fullName: string;
  } | null>(null);
  const [rejectingProfileUpdate, setRejectingProfileUpdate] =
    React.useState<ProfileUpdateRejectTarget | null>(null);
  const [previewPhotoUrl, setPreviewPhotoUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  const showSuccess = React.useCallback((message: string) => {
    setSuccessMsg(message);
    if (successTimerRef.current) clearTimeout(successTimerRef.current);
    successTimerRef.current = setTimeout(() => setSuccessMsg(null), 5000);
  }, []);

  const updateUrlParams = React.useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, val] of Object.entries(patch)) {
        if (!val) {
          next.delete(key);
        } else {
          next.set(key, val);
        }
      }
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const fetchInboxPage = React.useCallback(
    (cursor: string | undefined) => {
      if (isHistoryMode || isSupportTab) {
        return getAdminInboxCounts().then((res) => {
          if (!cursor) setCounts(res.counts);
          return { items: [] as AdminInboxItem[], nextCursor: null };
        });
      }
      return getAdminInbox({
        queue: activeQueue,
        limit: 25,
        cursor,
        includeCounts: cursor === undefined,
      }).then((res) => {
        if (!cursor && res.counts) setCounts(res.counts);
        return { items: res.items, nextCursor: res.nextCursor };
      });
    },
    [activeQueue, isHistoryMode, isSupportTab],
  );

  const {
    items: inboxItems,
    isInitialLoading: isInboxInitialLoading,
    isLoading: isInboxLoadingMore,
    hasMore: inboxHasMore,
    loadMore: inboxLoadMore,
    reload: reloadInbox,
    error: inboxLoadError,
  } = useCursorPagination(fetchInboxPage, { refreshOnFocus: true });

  const fetchHistoryPage = React.useCallback(
    (cursor: string | undefined) => {
      if (!isHistoryMode) {
        return Promise.resolve({ items: [] as Complaint[], nextCursor: null });
      }
      return getAllComplaints({
        cursor,
        limit: 25,
        status: historyStatus === "ALL" ? undefined : historyStatus,
        search: historySearch || undefined,
      });
    },
    [historySearch, historyStatus, isHistoryMode],
  );

  const {
    items: historyComplaints,
    isInitialLoading: isHistoryInitialLoading,
    isLoading: isHistoryLoadingMore,
    hasMore: historyHasMore,
    loadMore: historyLoadMore,
    reload: reloadHistory,
    error: historyLoadError,
  } = useCursorPagination(fetchHistoryPage, { refreshOnFocus: isHistoryMode });

  const refreshActiveView = React.useCallback(() => {
    setActionError(null);
    void reloadInbox();
    if (isHistoryMode) {
      void reloadHistory();
    }
  }, [isHistoryMode, reloadHistory, reloadInbox]);

  const handleActionSuccess = React.useCallback(
    (message: string) => {
      showSuccess(message);
      refreshActiveView();
    },
    [refreshActiveView, showSuccess],
  );

  const handleApproveVerification = async (userId: string) => {
    setActionError(null);
    try {
      await verifyCollector(userId, "APPROVE");
      handleActionSuccess(tCollectors("messages.collectorApproved"));
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, tCollectors("errors.updateCollectorFailed")));
    }
  };

  const handleApproveProfileUpdate = async (collectorId: string, requestId: string) => {
    setActionError(null);
    try {
      await reviewProfileUpdate(collectorId, requestId, "APPROVE");
      handleActionSuccess(tCollectors("messages.profileUpdateApproved"));
    } catch (err: unknown) {
      setActionError(
        resolveApiError(
          err,
          tErrors,
          tFields,
          tCollectors("errors.approveProfileUpdateFailed"),
        ),
      );
    }
  };

  const readTabCount = (tab: InboxQueueTab): number | null => {
    if (!counts) return null;
    if (tab === "ALL") return counts.total;
    if (tab === "support") return counts.supportUnread > 0 ? counts.supportUnread : counts.support;
    return counts[tab as InboxQueueKey];
  };

  const historyStatusOptions = [
    { value: "ALL", label: tComplaints("filters.statusAll") },
    { value: "OPEN", label: tComplaints("statuses.OPEN") },
    { value: "IN_REVIEW", label: tComplaints("statuses.IN_REVIEW") },
    { value: "RESOLVED", label: tComplaints("statuses.RESOLVED") },
    { value: "DISMISSED", label: tComplaints("statuses.DISMISSED") },
  ];

  const isRefreshing = isHistoryMode ? isHistoryInitialLoading : isInboxInitialLoading;
  const activeError =
    actionError ??
    (isHistoryMode && historyLoadError
      ? resolveApiError(historyLoadError, tErrors, tFields, tComplaints("errors.loadFailed"))
      : inboxLoadError
        ? resolveApiError(inboxLoadError, tErrors, tFields, tInbox("errors.loadFailed"))
        : null);

  const showMoreBtn = (onClick: () => void, loading: boolean) => (
    <div className="flex justify-center border-t border-neutral-100 py-2">
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7] disabled:opacity-60"
      >
        {loading ? tCommon("loadingMore") : tCommon("showMore")}
      </button>
    </div>
  );
  const quietBox = (icon: React.ReactNode, title: string, description?: string) => (
    <div className="flex items-start gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
      {icon}
      <div>
        <p className="text-body-sm font-semibold text-neutral-800">{title}</p>
        {description && <p className="text-caption text-neutral-500">{description}</p>}
      </div>
    </div>
  );
  const loadingBox = (
    <div className="rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 text-body-sm text-neutral-500 shadow-sm sm:px-6">{tInbox("loading")}</div>
  );

  return (
    <PageContainer className="py-8 lg:py-10 max-w-7xl">
      <section className={cn(portalType.headerCard, "mb-6")}>
        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{tInbox("title")}</h1>
            <p className={portalType.pageIntro}>{tInbox("subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={refreshActiveView}
            disabled={isRefreshing}
            aria-label={tInbox("refresh")}
            title={tInbox("refresh")}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
          >
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
          </button>
        </div>

        {/* Queue tabs with live counts */}
        <div
          role="tablist"
          aria-label={tInbox("title")}
          className="relative z-10 mt-4 flex w-fit max-w-full overflow-x-auto rounded-full border border-[#DFECE5] bg-white p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {QUEUE_TABS.map((tab) => {
            const isSelected = activeQueue === tab;
            const count = readTabCount(tab);
            const urgent =
              count !== null &&
              count > 0 &&
              (tab === "cashDisputes" || tab === "complaints" || (tab === "support" && (counts?.supportUnread ?? 0) > 0));
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => updateUrlParams({ queue: tab === "ALL" ? null : tab, mode: null })}
                className={cn(
                  "inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:shadow-focus",
                  isSelected ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
                )}
              >
                <span>{tInbox(`queues.${tab}`)}</span>
                {count !== null && (
                  <span
                    className={cn(
                      "tabular-nums text-caption",
                      isSelected ? "text-white/80" : urgent ? "font-bold text-error-700" : "text-neutral-400",
                    )}
                  >
                    {formatAdminNumber(count, locale)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {!isSupportTab && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-caption text-neutral-500">{tInbox("sla.legend")}</p>
          {activeQueue === "complaints" && (
            <div className="inline-flex rounded-full border border-[#DFECE5] bg-white p-1">
              {[
                { on: !isHistoryMode, label: tInbox("complaintsView.openQueue"), mode: null },
                { on: isHistoryMode, label: tInbox("complaintsView.historySearch"), mode: "history" },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  aria-pressed={b.on}
                  onClick={() => updateUrlParams({ mode: b.mode })}
                  className={cn(
                    "inline-flex min-h-[32px] items-center rounded-full px-3.5 text-caption font-semibold transition-colors",
                    b.on ? "bg-[#147D64] text-white" : "text-neutral-600 hover:bg-[#F4FBF7]",
                  )}
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {successMsg && (
        <div role="status" className="mb-4 rounded-2xl bg-[#EAF7F0] px-4 py-2.5 text-body-sm font-semibold text-[#147D64]">
          {successMsg}
        </div>
      )}
      {activeError && (
        <ErrorBanner title={tComplaints("actionFailed")} className="mb-4">
          {activeError}
        </ErrorBanner>
      )}

      {isSupportTab ? (
        <SupportInboxTab onCountsChanged={() => void reloadInbox()} />
      ) : isHistoryMode ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setHistorySearch(historySearchDraft.trim());
            }}
            className="mb-4 flex flex-wrap items-center gap-2"
            role="search"
          >
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
              <input
                value={historySearchDraft}
                onChange={(e) => setHistorySearchDraft(e.target.value)}
                placeholder={tComplaints("filters.searchPlaceholder")}
                aria-label={tComplaints("filters.searchPlaceholder")}
                className="h-10 w-full rounded-full border border-neutral-200 bg-white pl-9 pr-3 text-body-sm text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
              />
            </div>
            <FilterPillSelect
              label={tComplaints("filters.statusLabel")}
              value={historyStatus}
              options={historyStatusOptions}
              onChange={setHistoryStatus}
              active={historyStatus !== "ALL"}
            />
            <button type="submit" className="sr-only">{tComplaints("filters.apply")}</button>
          </form>

          {isHistoryInitialLoading ? (
            loadingBox
          ) : historyComplaints.length === 0 ? (
            quietBox(
              <MessageSquare className="mt-0.5 h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />,
              tComplaints("empty.title"),
              tComplaints("empty.description"),
            )
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
              <div className="divide-y divide-neutral-100">
                {historyComplaints.map((complaint) => (
                  <ComplaintQueueCard
                    key={complaint.id}
                    complaint={complaint}
                    showQueueLabel={false}
                    onUpdateStatus={setEditingComplaint}
                    onPreviewPhoto={setPreviewPhotoUrl}
                  />
                ))}
              </div>
              {historyHasMore && showMoreBtn(historyLoadMore, isHistoryLoadingMore)}
            </div>
          )}
        </>
      ) : isInboxInitialLoading ? (
        loadingBox
      ) : inboxItems.length === 0 ? (
        quietBox(
          <Inbox className="mt-0.5 h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />,
          tInbox(`empty.${activeQueue}.title`),
          tInbox(`empty.${activeQueue}.description`),
        )
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
          <div className="divide-y divide-neutral-100">
          {inboxItems.map((item) => {
            const showQueueLabel = activeQueue === "ALL";
            switch (item.queue) {
              case "complaints":
                return (
                  <ComplaintQueueCard
                    key={`complaints:${item.id}`}
                    complaint={item.data}
                    slaMeta={{ ageMinutes: item.ageMinutes, slaStatus: item.slaStatus }}
                    showQueueLabel={showQueueLabel}
                    onUpdateStatus={setEditingComplaint}
                    onPreviewPhoto={setPreviewPhotoUrl}
                  />
                );
              case "cashDisputes":
                return (
                  <CashDisputeQueueCard
                    key={`cashDisputes:${item.id}`}
                    item={item}
                    showQueueLabel={showQueueLabel}
                    onResolve={setResolvingDispute}
                  />
                );
              case "wasteReviews":
                return (
                  <WasteReviewQueueCard
                    key={`wasteReviews:${item.id}`}
                    item={item}
                    showQueueLabel={showQueueLabel}
                    onReview={setReviewingWaste}
                    onPreviewPhoto={setPreviewPhotoUrl}
                  />
                );
              case "verifications":
                return (
                  <VerificationQueueCard
                    key={`verifications:${item.id}`}
                    item={item}
                    showQueueLabel={showQueueLabel}
                    onApprove={handleApproveVerification}
                    onReject={(userId, fullName) => setRejectingCollector({ userId, fullName })}
                    onPreviewPhoto={setPreviewPhotoUrl}
                  />
                );
              case "profileUpdates":
                return (
                  <ProfileUpdateQueueCard
                    key={`profileUpdates:${item.id}`}
                    item={item}
                    showQueueLabel={showQueueLabel}
                    onApproveUpdate={handleApproveProfileUpdate}
                    onRejectUpdate={setRejectingProfileUpdate}
                  />
                );
            }
          })}
          </div>
          {inboxHasMore && showMoreBtn(inboxLoadMore, isInboxLoadingMore)}
        </div>
      )}

      <ComplaintStatusModal
        complaint={editingComplaint}
        onClose={() => setEditingComplaint(null)}
        onSuccess={handleActionSuccess}
      />

      <CashDisputeModal
        dispute={resolvingDispute}
        onClose={() => setResolvingDispute(null)}
        onSuccess={handleActionSuccess}
      />

      <WasteReviewModal
        report={reviewingWaste}
        onClose={() => setReviewingWaste(null)}
        onSuccess={handleActionSuccess}
      />

      <VerificationRejectModal
        target={rejectingCollector}
        onClose={() => setRejectingCollector(null)}
        onSuccess={handleActionSuccess}
      />

      <ProfileUpdateRejectModal
        target={rejectingProfileUpdate}
        onClose={() => setRejectingProfileUpdate(null)}
        onSuccess={handleActionSuccess}
      />

      <PhotoPreviewModal
        previewUrl={previewPhotoUrl}
        onClose={() => setPreviewPhotoUrl(null)}
      />
    </PageContainer>
  );
}

export default function AdminInboxPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const tInbox = useTranslations("adminInbox");

  if (isAuthLoading) {
    return (
      <PageContainer className="py-8 lg:py-10 max-w-7xl">
        <div className="p-8 text-neutral-600">{tInbox("loading")}</div>
      </PageContainer>
    );
  }
  if (!user || user.role !== "ADMIN") {
    return null;
  }

  return (
    <React.Suspense
      fallback={
        <PageContainer className="py-8 lg:py-10 max-w-7xl">
          <div className="p-8 text-neutral-600">{tInbox("loading")}</div>
        </PageContainer>
      }
    >
      <InboxContent />
    </React.Suspense>
  );
}
