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
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { Input } from "@/components/Input";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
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

  return (
    <PageContainer className="py-8 lg:py-10 max-w-7xl">
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)] flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="max-w-2xl">
          <PageHeader title={tInbox("title")} subtitle={tInbox("subtitle")} className="mb-0" />
        </div>
        <Button
          variant="secondary"
          className="min-h-[48px] bg-white gap-2 shrink-0"
          onClick={refreshActiveView}
          disabled={isRefreshing}
        >
          <RefreshCw
            className={cn("h-4 w-4", isRefreshing && "animate-spin")}
            aria-hidden="true"
          />
          <span>{tInbox("refresh")}</span>
        </Button>
      </div>

      {/* Queue Tabs + Live Counts */}
      <div
        role="tablist"
        aria-label={tInbox("title")}
        className="flex flex-wrap items-center gap-2 mb-4"
      >
        {QUEUE_TABS.map((tab) => {
          const isSelected = activeQueue === tab;
          const count = readTabCount(tab);
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() =>
                updateUrlParams({
                  queue: tab === "ALL" ? null : tab,
                  mode: null,
                })
              }
              className={cn(
                "inline-flex min-h-[48px] items-center gap-2 rounded-lg border px-4 text-body-sm font-semibold transition-colors focus-visible:outline-none focus-visible:shadow-focus",
                isSelected
                  ? "border-role-admin-700 bg-role-admin-700 text-white"
                  : "border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-50",
              )}
            >
              <span>{tInbox(`queues.${tab}`)}</span>
              {count !== null && (
                <span
                  className={cn(
                    "inline-flex min-w-[24px] items-center justify-center rounded-full px-2 py-0 font-data tabular-nums text-caption font-bold",
                    isSelected
                      ? "bg-white text-role-admin-900"
                      : count > 0 &&
                          (tab === "cashDisputes" ||
                            tab === "complaints" ||
                            (tab === "support" && (counts?.supportUnread ?? 0) > 0))
                        ? "bg-error-50 text-error-700"
                        : "bg-neutral-100 text-neutral-800",
                  )}
                >
                  {formatAdminNumber(count, locale)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* SLA Guidance & Complaints History Mode Toggle */}
      {!isSupportTab && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3 mb-6">
          <p className="text-caption text-neutral-700">{tInbox("sla.legend")}</p>

          {activeQueue === "complaints" && (
            <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-1 gap-1">
              <button
                type="button"
                aria-pressed={!isHistoryMode}
                onClick={() => updateUrlParams({ mode: null })}
                className={cn(
                  "min-h-[48px] rounded-md px-3 text-caption font-semibold transition-colors",
                  !isHistoryMode
                    ? "bg-role-admin-700 text-white"
                    : "text-neutral-700 hover:bg-white",
                )}
              >
                {tInbox("complaintsView.openQueue")}
              </button>
              <button
                type="button"
                aria-pressed={isHistoryMode}
                onClick={() => updateUrlParams({ mode: "history" })}
                className={cn(
                  "min-h-[48px] rounded-md px-3 text-caption font-semibold transition-colors",
                  isHistoryMode
                    ? "bg-role-admin-700 text-white"
                    : "text-neutral-700 hover:bg-white",
                )}
              >
                {tInbox("complaintsView.historySearch")}
              </button>
            </div>
          )}
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-success-500 bg-success-50 p-4 text-body-sm font-medium text-success-700"
        >
          {successMsg}
        </div>
      )}
      {activeError && (
        <ErrorBanner title={tComplaints("actionFailed")} className="mb-6">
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
            className="flex flex-wrap items-center gap-3 mb-6"
          >
            <Input
              value={historySearchDraft}
              onChange={(e) => setHistorySearchDraft(e.target.value)}
              placeholder={tComplaints("filters.searchPlaceholder")}
              aria-label={tComplaints("filters.searchPlaceholder")}
              icon={<Search className="h-4 w-4 text-neutral-400" />}
              wrapperClassName="min-w-[220px] flex-1 max-w-md"
              className="min-h-[48px]"
            />
            <FilterPillSelect
              label={tComplaints("filters.statusLabel")}
              value={historyStatus}
              options={historyStatusOptions}
              onChange={setHistoryStatus}
              active={historyStatus !== "ALL"}
            />
            <Button type="submit" variant="secondary" className="min-h-[48px] bg-white">
              {tComplaints("filters.apply")}
            </Button>
          </form>

          {isHistoryInitialLoading ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-neutral-600">
              {tInbox("loading")}
            </div>
          ) : historyComplaints.length === 0 ? (
            <Card className="py-16 text-center flex flex-col items-center justify-center bg-white border border-dashed border-neutral-300 shadow-none rounded-xl">
              <MessageSquare className="w-12 h-12 text-neutral-400 mb-4" aria-hidden="true" />
              <p className="text-body font-medium text-neutral-900">{tComplaints("empty.title")}</p>
              <p className="text-body-sm text-neutral-600 mt-1">
                {tComplaints("empty.description")}
              </p>
            </Card>
          ) : (
            <div className="flex flex-col gap-4">
              {historyComplaints.map((complaint) => (
                <ComplaintQueueCard
                  key={complaint.id}
                  complaint={complaint}
                  showQueueLabel={false}
                  onUpdateStatus={setEditingComplaint}
                  onPreviewPhoto={setPreviewPhotoUrl}
                />
              ))}
              {historyHasMore && (
                <div className="flex justify-center mt-2">
                  <LoadMoreButton
                    hasMore={historyHasMore}
                    isLoading={isHistoryLoadingMore}
                    onClick={historyLoadMore}
                  />
                </div>
              )}
            </div>
          )}
        </>
      ) : isInboxInitialLoading ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-neutral-600">
          {tInbox("loading")}
        </div>
      ) : inboxItems.length === 0 ? (
        <Card className="py-16 text-center flex flex-col items-center justify-center bg-white border border-dashed border-neutral-300 shadow-none rounded-xl">
          <Inbox className="w-12 h-12 text-neutral-400 mb-4" aria-hidden="true" />
          <p className="text-body font-medium text-neutral-900">
            {tInbox(`empty.${activeQueue}.title`)}
          </p>
          <p className="text-body-sm text-neutral-600 mt-1 max-w-md">
            {tInbox(`empty.${activeQueue}.description`)}
          </p>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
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

          {inboxHasMore && (
            <div className="flex justify-center mt-2">
              <LoadMoreButton
                hasMore={inboxHasMore}
                isLoading={isInboxLoadingMore}
                onClick={inboxLoadMore}
              />
            </div>
          )}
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
