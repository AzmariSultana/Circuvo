"use client";

import { itemKey, useMaterialName } from "@/lib/materials";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Banknote, Calendar, CheckCircle2, Clock, CreditCard, FileText, MapPin, Package, Receipt, Wallet } from "lucide-react";
import { CollectorMain } from "@/components/collector/CollectorMain";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { MakePaymentModal } from "@/components/MakePaymentModal";
import { Modal } from "@/components/Modal";
import { ReceiptModal } from "@/components/ReceiptModal";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import {
  isAwaitingCashConfirmation,
  listPaymentsHistory,
  type PaymentRecord,
} from "@/lib/api/payments";
import {
  formatEstimatedWeightRange,
  listCollectorHistory,
  type PickupRequestSummary,
} from "@/lib/api/pickups";
import { resolveApiError } from "@/lib/apiError";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { getMyStats, type CollectorStatsSummary } from "@/lib/api/users";
import { orderNumber } from "@/lib/orderNumber";
import { cn, formatAddressParts } from "@/lib/utils";
import { isWasteCategory } from "@/lib/wasteCategories";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { portalType } from "@/components/portalType";

type TabId = "payments" | "collections";
type PaymentFilter = "ALL" | "DUE" | "PAID";

const KNOWN_PAYMENT_STATUSES = new Set(["COMPLETED", "PENDING", "FAILED", "CANCELLED"]);


const LIST_PREVIEW = 5;

/** "Show more / Show less" under a list that shows only its latest entries at first. */
function ShowMoreToggle({
  show,
  expanded,
  onToggle,
  moreLabel,
  lessLabel,
}: {
  show: boolean;
  expanded: boolean;
  onToggle: () => void;
  moreLabel: string;
  lessLabel: string;
}) {
  if (!show) return null;
  return (
    <div className="flex justify-center">
      <button
        type="button"
        onClick={onToggle}
        className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
      >
        {expanded ? lessLabel : moreLabel}
      </button>
    </div>
  );
}

function normalizeTab(raw: string | null): TabId {
  return raw === "collections" ? "collections" : "payments";
}

function ListSkeleton({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="divide-y divide-neutral-200 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm"
    >
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-start justify-between gap-4 p-5 animate-pulse">
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-4 w-36 rounded bg-neutral-200" />
            <div className="h-5 w-48 rounded bg-neutral-200" />
            <div className="h-4 w-64 max-w-full rounded bg-neutral-100" />
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="h-6 w-20 rounded bg-neutral-200" />
            <div className="h-10 w-24 rounded-xl bg-neutral-100" />
          </div>
        </div>
      ))}
    </div>
  );
}

function PageSkeleton({ label }: { label: string }) {
  return (
    <CollectorMain>
      <div role="status" aria-label={label} className="flex flex-col gap-6 animate-pulse">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="h-8 w-52 rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-72 max-w-full rounded bg-neutral-100" />
        </div>
        <div className="h-14 rounded-2xl border border-neutral-200 bg-white" />
        <ListSkeleton label={label} />
      </div>
    </CollectorMain>
  );
}

function CollectionDetailsModal({
  request,
  onClose,
  onPayClick,
  onReceiptClick,
}: {
  request: PickupRequestSummary;
  onClose: () => void;
  onPayClick: (pickupId: string, amount: number) => void;
  onReceiptClick: (pickupId: string) => void;
}) {
  const t = useTranslations("collectorHistory");
  const tWaste = useTranslations("wasteCategories");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 });
  const formatCompletedAt = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale, {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));
  const categoryLabel = useMaterialName();

  const totalEarned = request.bidAmountsPerKg
    ? request.items.reduce(
        (sum, item) => sum + (item.exactWeightKg || 0) * (request.bidAmountsPerKg![itemKey(item)] || 0),
        0,
      )
    : 0;

  return (
    <Modal isOpen={true} onClose={onClose} title={t("modal.title")} maxWidthClassName="max-w-xl">
      <div className="flex flex-col gap-5 py-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-data rounded-md bg-neutral-100 px-2 py-1 text-caption font-semibold text-neutral-800">
            {orderNumber(request.id)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-success-500/30 bg-success-50 px-3 py-1 text-caption font-semibold text-success-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>{t("modal.collectionCompleted")}</span>
          </span>
        </div>

        {totalEarned > 0 && (
          <div
            className={cn(
              "flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between",
              request.hasPayment
                ? "border-success-500/30 bg-success-50"
                : "border-warning-500/40 bg-warning-50",
            )}
          >
            <div>
              <p className="text-caption font-semibold text-neutral-600">{t("modal.paymentStatus")}</p>
              <p
                className={cn(
                  "mt-1 font-heading text-h4 font-bold",
                  request.hasPayment ? "text-success-700" : "text-warning-700",
                )}
              >
                {request.hasPayment ? t("modal.paymentCompleted") : t("modal.paymentPending")}
              </p>
            </div>
            <div>
              {request.hasPayment ? (
                <button
                  type="button"
                  onClick={() => onReceiptClick(request.id)}
                  className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-900 hover:bg-neutral-50"
                >
                  {t("modal.viewReceipt")}
                </button>
              ) : request.cashAwaitingConfirmation ? (
                <span className="text-body-sm font-semibold text-warning-700">
                  {t("modal.cashAwaitingConfirmation")}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onPayClick(request.id, totalEarned)}
                  className="min-h-[48px] rounded-xl bg-role-collector-700 px-5 text-body-sm font-semibold text-white hover:bg-role-collector-900"
                >
                  {t("modal.makePayment")}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 text-body-sm">
          <div className="flex items-start gap-3">
            <MapPin className="mt-1 h-4 w-4 shrink-0 text-role-collector-700" aria-hidden="true" />
            <div>
              <p className="text-caption font-medium text-neutral-500">{t("modal.location")}</p>
              <p className="font-semibold text-neutral-900">
                {formatAddressParts(request.pickupFormattedAddress, request.serviceArea).title ||
                  t("card.areaProtected")}
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Calendar className="mt-1 h-4 w-4 shrink-0 text-role-collector-700" aria-hidden="true" />
            <div>
              <p className="text-caption font-medium text-neutral-500">{t("modal.completedDate")}</p>
              <p className="font-semibold text-neutral-900">{formatCompletedAt(request.updatedAt)}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Banknote className="mt-1 h-4 w-4 shrink-0 text-success-700" aria-hidden="true" />
            <div>
              <p className="text-caption font-medium text-neutral-500">{t("modal.payableAmount")}</p>
              <p className="font-data text-data-lg font-bold tabular-nums text-neutral-900">
                {totalEarned > 0 ? `৳${nf.format(totalEarned)}` : t("modal.na")}
              </p>
            </div>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-body-sm font-semibold text-neutral-900">{t("modal.materialsTitle")}</h3>
          <div className="divide-y divide-[#E6EFEA] overflow-hidden rounded-2xl border border-[#DFECE5] bg-white">
            {request.items.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-body-sm">
                <span className="flex items-center gap-2.5 font-medium text-[#152822]">
                  <MaterialCategorySticker category={item.category} className="h-7 w-8 shrink-0" />
                  <span>{categoryLabel(itemKey(item))}</span>
                </span>
                <span className="font-data font-bold tabular-nums text-[#152822]">
                  {item.exactWeightKg ? `${nf.format(item.exactWeightKg)} ${t("modal.unitKg")}` : "-"}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function CollectorMoneyAndJobsContent() {
  const t = useTranslations("collectorPaymentHistory");
  const tHist = useTranslations("collectorHistory");
  const tWaste = useTranslations("wasteCategories");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 2 });
  const intFmt = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 0 });
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);

  const urlTab = normalizeTab(searchParams.get("tab"));
  const [pendingTab, setPendingTab] = React.useState<{ forUrl: TabId; value: TabId } | null>(null);
  const activeTab = pendingTab && pendingTab.forUrl === urlTab ? pendingTab.value : urlTab;

  const selectTab = (tab: TabId) => {
    setPendingTab({ forUrl: urlTab, value: tab });
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "payments") {
      params.delete("tab");
    } else {
      params.set("tab", tab);
    }
    const qs = params.toString();
    router.replace(qs ? `/collector/payment-history?${qs}` : "/collector/payment-history", {
      scroll: false,
    });
  };

  const gatewayStatus = searchParams.get("status");
  const banner =
    gatewayStatus === "success"
      ? ["border-success-500/30 bg-success-50 text-success-700", t("statusBanners.success")]
      : gatewayStatus === "fail" || gatewayStatus === "error"
        ? ["border-error-500/30 bg-error-50 text-error-700", t("statusBanners.fail")]
        : gatewayStatus === "cancel"
          ? ["border-warning-500/40 bg-warning-50 text-warning-700", t("statusBanners.cancel")]
          : null;

  const [paymentFilter, setPaymentFilter] = React.useState<PaymentFilter>("ALL");
  // Only the latest entries show until the collector asks for the rest.
  const [showAllPayments, setShowAllPayments] = React.useState(false);
  const [showAllHistory, setShowAllHistory] = React.useState(false);
  const [payTarget, setPayTarget] = React.useState<{ pickupId: string; amount: number } | null>(null);
  const [receiptPickupId, setReceiptPickupId] = React.useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = React.useState<PickupRequestSummary | null>(null);

  const fetchPaymentsPage = React.useCallback(
    (cursor: string | undefined) => listPaymentsHistory({ cursor }),
    [],
  );
  const {
    items: rawPayments,
    isInitialLoading: isPaymentsLoading,
    isLoading: isLoadingMorePayments,
    hasMore: hasMorePayments,
    loadMore: loadMorePayments,
    error: paymentsError,
    reload: reloadPayments,
  } = useCursorPagination(fetchPaymentsPage);

  const fetchHistoryPage = React.useCallback(
    (cursor: string | undefined) => listCollectorHistory({ cursor }),
    [],
  );
  const {
    items: historyRequests,
    isInitialLoading: isHistoryLoading,
    isLoading: isLoadingMoreHistory,
    hasMore: hasMoreHistory,
    loadMore: loadMoreHistory,
    error: historyError,
    reload: reloadHistory,
  } = useCursorPagination(fetchHistoryPage);

  const payments = React.useMemo(
    () =>
      user ? rawPayments.filter((p: PaymentRecord) => p.payerId === user.id && p.pickupId != null) : [],
    [rawPayments, user],
  );

  // Headline numbers come from the server's totals (all records); the loaded pages are only a fallback.
  const [serverSummary, setServerSummary] = React.useState<CollectorStatsSummary | null>(null);
  React.useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getMyStats()
      .then((r) => {
        if (!cancelled && r.summary) setServerSummary(r.summary);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, rawPayments]);

  const totalPaidAmount = React.useMemo(
    () =>
      serverSummary
        ? serverSummary.totalPaidBdt
        : payments.filter((p) => p.status === "COMPLETED").reduce((sum, p) => sum + p.amount, 0),
    [payments, serverSummary],
  );
  const dueOrDisputedCount = React.useMemo(
    () => (serverSummary ? serverSummary.awaitingPaymentCount : payments.filter((p) => p.status !== "COMPLETED").length),
    [payments, serverSummary],
  );
  const completedPaymentsCount = React.useMemo(
    () =>
      serverSummary?.paidPaymentsCount != null
        ? serverSummary.paidPaymentsCount
        : payments.filter((p) => p.status === "COMPLETED").length,
    [payments, serverSummary],
  );

  const filteredPayments = React.useMemo(() => {
    if (paymentFilter === "DUE") return payments.filter((p) => p.status !== "COMPLETED");
    if (paymentFilter === "PAID") return payments.filter((p) => p.status === "COMPLETED");
    return payments;
  }, [payments, paymentFilter]);

  const formatDateTime = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));

  const formatShortDate = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "Asia/Dhaka",
    }).format(new Date(iso));

  const categoryLabel = useMaterialName();

  if (isAuthLoading) {
    return <PageSkeleton label={t("loading")} />;
  }

  if (!user) return null;

  const paymentsErrorMsg = paymentsError
    ? resolveApiError(paymentsError, tErrors, tFields, t("loadError"))
    : null;
  const historyErrorMsg = historyError
    ? resolveApiError(historyError, tErrors, tFields, tHist("loadError"))
    : null;

  return (
    <CollectorMain>
      {/* Header Card */}
      <section className={portalType.headerCard}>
        <h1 className={portalType.pageTitle}>{t("title")}</h1>
        <p className={portalType.pageIntro}>{t("subtitle")}</p>
      </section>

      {banner && (
        <p role="status" className={cn("rounded-2xl border p-4 text-body-sm font-semibold", banner[0])}>
          {banner[1]}
        </p>
      )}

      {/* Segmented 2-Tab Bar */}
      <nav aria-label={t("title")}>
        <div
          role="tablist"
          className="inline-flex max-w-full flex-wrap gap-1 rounded-full border border-neutral-200 bg-white p-1 shadow-sm"
        >
          <button
            type="button"
            role="tab"
            id="collector-tab-payments"
            aria-selected={activeTab === "payments"}
            onClick={() => selectTab("payments")}
            className={cn(
              "flex min-h-[40px] items-center justify-center gap-2 rounded-full px-5 text-body-sm font-semibold transition-colors",
              activeTab === "payments" ? "bg-[#147D64] text-white shadow-sm" : "text-neutral-600 hover:text-neutral-900",
            )}
          >
            <Wallet className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t("tabs.payments")}</span>
          </button>

          <button
            type="button"
            role="tab"
            id="collector-tab-collections"
            aria-selected={activeTab === "collections"}
            onClick={() => selectTab("collections")}
            className={cn(
              "flex min-h-[40px] items-center justify-center gap-2 rounded-full px-5 text-body-sm font-semibold transition-colors",
              activeTab === "collections" ? "bg-[#147D64] text-white shadow-sm" : "text-neutral-600 hover:text-neutral-900",
            )}
          >
            <Package className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t("tabs.collections")}</span>
          </button>
        </div>
      </nav>

      {/* Tab 1: Payments */}
      {activeTab === "payments" && (
        <div role="tabpanel" aria-labelledby="collector-tab-payments" className="flex flex-col gap-5">
          {/* Three numbers in one plain strip */}
          <div className="grid grid-cols-1 divide-y divide-neutral-100 rounded-3xl border border-[#DFECE5] bg-white shadow-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="px-5 py-5 sm:px-6">
              <p className={portalType.statLabel}>{t("kpis.totalPaid")}</p>
              <p className={`${portalType.statValue} text-neutral-900`}>৳{intFmt.format(Math.round(totalPaidAmount))}</p>
            </div>
            <div className="px-5 py-5 sm:px-6">
              <p className={portalType.statLabel}>{t("kpis.dueOrDisputed")}</p>
              <p className={`${portalType.statValue} ${dueOrDisputedCount > 0 ? "text-warning-700" : "text-neutral-900"}`}>
                {intFmt.format(dueOrDisputedCount)}
              </p>
            </div>
            <div className="px-5 py-5 sm:px-6">
              <p className={portalType.statLabel}>{t("kpis.completedCount")}</p>
              <p className={`${portalType.statValue} text-neutral-900`}>{intFmt.format(completedPaymentsCount)}</p>
            </div>
          </div>

          {/* 3 Simple Filter Pills */}
          <div className="inline-flex flex-wrap gap-1 self-start rounded-full border border-neutral-200 bg-white p-1">
            {(["ALL", "DUE", "PAID"] as const).map((key) => {
              const selected = paymentFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setPaymentFilter(key);
                    setShowAllPayments(false);
                  }}
                  aria-pressed={selected}
                  className={cn(
                    "min-h-[36px] rounded-full px-4 text-caption font-semibold transition-colors",
                    selected ? "bg-[#147D64] text-white" : "text-neutral-600 hover:text-neutral-900",
                  )}
                >
                  {t(`filters.${key}`)}
                </button>
              );
            })}
          </div>

          {paymentsErrorMsg && (
            <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <ErrorBanner>{paymentsErrorMsg}</ErrorBanner>
              <button
                type="button"
                onClick={() => void reloadPayments()}
                className="min-h-[48px] shrink-0 self-start rounded-xl border border-role-collector-700 px-4 text-body-sm font-semibold text-role-collector-700 hover:bg-role-collector-50 sm:self-auto"
              >
                {tCommon("retry")}
              </button>
            </div>
          )}

          {isPaymentsLoading ? (
            <ListSkeleton label={t("loading")} />
          ) : filteredPayments.length === 0 ? (
            <section className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-neutral-300 bg-white px-6 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-neutral-500">
                <Receipt className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-body font-semibold text-neutral-900">{t("empty.title")}</h2>
              <p className="max-w-sm text-body-sm text-neutral-600">{t("empty.description")}</p>
            </section>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
              <ul className="divide-y divide-neutral-100">
                {(showAllPayments ? filteredPayments : filteredPayments.slice(0, LIST_PREVIEW)).map((payment) => {
                  const isCompleted = payment.status === "COMPLETED";
                  const isPending = payment.status === "PENDING";
                  const isOnline = payment.paymentMethod === "SSLCOMMERZ";
                  const awaitingCash = isAwaitingCashConfirmation(payment);
                  const hasCashDispute = Boolean(payment.cashDisputedAt) && !isCompleted;
                  const localizedStatus = KNOWN_PAYMENT_STATUSES.has(payment.status)
                    ? t(`statuses.${payment.status}`)
                    : payment.status;

                  return (
                    <li key={payment.id} className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-[#F8FCFA]">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF7F0] text-[#147D64]">
                            {isOnline ? (
                              <CreditCard className="h-5 w-5" aria-hidden="true" />
                            ) : payment.paymentMethod === "NOT_SELECTED" ? (
                              <Clock className="h-5 w-5" aria-hidden="true" />
                            ) : (
                              <Banknote className="h-5 w-5" aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-body-sm font-semibold text-neutral-900">
                              {t("row.toHousehold", { name: payment.customer.fullName })}
                            </p>
                            <p className="mt-0.5 truncate text-caption text-neutral-500">
                              {payment.pickupId ? `${orderNumber(payment.pickupId)} · ` : ""}
                              {formatDateTime(payment.createdAt)} ·{" "}
                              {isOnline
                                ? t("row.methodOnline")
                                : payment.paymentMethod === "NOT_SELECTED"
                                  ? t("row.methodNotSelected")
                                  : t("row.methodCash")}
                              {isOnline && payment.transactionId ? ` · ${payment.transactionId}` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 sm:shrink-0 sm:justify-end">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full px-2.5 py-0.5 text-caption font-semibold",
                              isCompleted
                                ? "bg-success-50 text-success-700"
                                : isPending
                                  ? "bg-warning-50 text-warning-700"
                                  : "bg-error-50 text-error-700",
                            )}
                          >
                            {awaitingCash ? t("row.awaitingConfirmation") : localizedStatus}
                          </span>
                          <span className="min-w-[72px] text-right font-data text-body font-bold tabular-nums text-neutral-900">
                            ৳{nf.format(payment.amount)}
                          </span>

                          {!isCompleted && !awaitingCash && payment.pickupId && (
                            <button
                              type="button"
                              onClick={() =>
                                setPayTarget({ pickupId: payment.pickupId!, amount: payment.amount })
                              }
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550]"
                            >
                              <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>{t("row.payNow")}</span>
                            </button>
                          )}

                          {isCompleted && payment.pickupId && (
                            <button
                              type="button"
                              onClick={() => setReceiptPickupId(payment.pickupId)}
                              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-800 transition-colors hover:border-primary-300 hover:text-primary-800"
                            >
                              <FileText className="h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
                              <span>{t("row.receiptButton")}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {hasCashDispute && (
                        <div
                          role="alert"
                          className="flex items-start gap-2 rounded-xl border border-error-500/30 bg-error-50 p-3 text-body-sm font-medium text-error-700"
                        >
                          <AlertTriangle className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            {t("row.cashDisputedNotice", { count: payment.cashRejectionCount ?? 1 })}
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <ShowMoreToggle
            show={filteredPayments.length > LIST_PREVIEW || hasMorePayments}
            expanded={showAllPayments}
            onToggle={() => setShowAllPayments((v) => !v)}
            moreLabel={tCommon("showMore")}
            lessLabel={tCommon("showLess")}
          />
          {showAllPayments && hasMorePayments && (
            <div className="flex justify-center">
              <LoadMoreButton
                hasMore={hasMorePayments}
                isLoading={isLoadingMorePayments}
                onClick={loadMorePayments}
              />
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Completed Jobs */}
      {activeTab === "collections" && (
        <div role="tabpanel" aria-labelledby="collector-tab-collections" className="flex flex-col gap-5">
          {historyErrorMsg && (
            <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <ErrorBanner>{historyErrorMsg}</ErrorBanner>
              <button
                type="button"
                onClick={() => void reloadHistory()}
                className="min-h-[48px] shrink-0 self-start rounded-xl border border-role-collector-700 px-4 text-body-sm font-semibold text-role-collector-700 hover:bg-role-collector-50 sm:self-auto"
              >
                {tCommon("retry")}
              </button>
            </div>
          )}

          {isHistoryLoading ? (
            <ListSkeleton label={tHist("loading")} />
          ) : historyRequests.length === 0 ? (
            <section className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-neutral-300 bg-white px-6 py-10 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-success-500/20 bg-success-50 text-success-700">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="text-body font-semibold text-neutral-900">{tHist("empty.title")}</h2>
              <p className="max-w-sm text-body-sm text-neutral-600">{tHist("empty.description")}</p>
            </section>
          ) : (
            <div className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
              <ul className="divide-y divide-neutral-100">
                {(showAllHistory ? historyRequests : historyRequests.slice(0, LIST_PREVIEW)).map((req) => {
                  const totalEarned = req.bidAmountsPerKg
                    ? req.items.reduce(
                        (sum, item) =>
                          sum + (item.exactWeightKg || 0) * (req.bidAmountsPerKg![itemKey(item)] || 0),
                        0,
                      )
                    : 0;
                  const weightLabel = formatEstimatedWeightRange(
                    req.estimatedMinKg,
                    req.estimatedMaxKg,
                    req.items,
                    { locale },
                  );

                  return (
                    <li
                      key={req.id}
                      className="flex flex-col gap-4 px-5 py-4 transition-colors hover:bg-[#F8FCFA] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-data text-caption font-semibold text-neutral-500">
                            {orderNumber(req.id)}
                          </span>
                          {totalEarned > 0 && (
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2.5 py-0.5 text-caption font-semibold",
                                req.hasPayment ? "bg-success-50 text-success-700" : "bg-warning-50 text-warning-700",
                              )}
                            >
                              {req.hasPayment
                                ? tHist("card.paidBadge")
                                : req.cashAwaitingConfirmation
                                  ? tHist("card.awaitingCashBadge")
                                  : tHist("card.unpaidBadge")}
                            </span>
                          )}
                        </div>

                        <p className="truncate text-body-sm font-semibold text-neutral-900">
                          {formatAddressParts(req.pickupFormattedAddress, req.serviceArea).title ||
                            tHist("card.areaProtected")}
                        </p>

                        <p className="mt-0.5 truncate text-caption text-neutral-500">
                          {formatShortDate(req.updatedAt)} · {req.items.map((item) => categoryLabel(itemKey(item))).join(", ")}
                          {weightLabel ? ` · ${weightLabel}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                        <span className="min-w-[72px] text-right font-data text-body font-bold tabular-nums text-neutral-900">
                          {totalEarned > 0 ? `৳${nf.format(totalEarned)}` : tHist("card.na")}
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedRequest(req)}
                          className="inline-flex min-h-[40px] items-center rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-800 transition-colors hover:border-primary-300 hover:text-primary-800"
                        >
                          {tHist("card.viewDetails")}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <ShowMoreToggle
            show={historyRequests.length > LIST_PREVIEW || hasMoreHistory}
            expanded={showAllHistory}
            onToggle={() => setShowAllHistory((v) => !v)}
            moreLabel={tCommon("showMore")}
            lessLabel={tCommon("showLess")}
          />
          {showAllHistory && hasMoreHistory && (
            <div className="flex justify-center">
              <LoadMoreButton
                hasMore={hasMoreHistory}
                isLoading={isLoadingMoreHistory}
                onClick={loadMoreHistory}
              />
            </div>
          )}
        </div>
      )}

      {selectedRequest && (
        <CollectionDetailsModal
          request={selectedRequest}
          onClose={() => setSelectedRequest(null)}
          onPayClick={(pickupId, amount) => {
            setSelectedRequest(null);
            setPayTarget({ pickupId, amount });
          }}
          onReceiptClick={(pickupId) => {
            setSelectedRequest(null);
            setReceiptPickupId(pickupId);
          }}
        />
      )}

      {receiptPickupId && (
        <ReceiptModal pickupId={receiptPickupId} onClose={() => setReceiptPickupId(null)} />
      )}

      {payTarget && (
        <MakePaymentModal
          pickupId={payTarget.pickupId}
          amount={payTarget.amount}
          onClose={() => setPayTarget(null)}
          onSuccess={() => {
            setPayTarget(null);
            reloadPayments();
            reloadHistory();
          }}
        />
      )}
    </CollectorMain>
  );
}

export default function CollectorPaymentHistoryPage() {
  const t = useTranslations("collectorPaymentHistory");
  return (
    <React.Suspense fallback={<PageSkeleton label={t("loading")} />}>
      <CollectorMoneyAndJobsContent />
    </React.Suspense>
  );
}
