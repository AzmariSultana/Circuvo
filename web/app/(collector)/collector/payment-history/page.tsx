"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertTriangle,
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  MapPin,
  Package,
  Receipt,
  Wallet,
} from "lucide-react";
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
import { orderNumber } from "@/lib/orderNumber";
import { usePickupStatusLabel } from "@/lib/pickupStatus";
import { cn, formatAddressParts } from "@/lib/utils";
import { isWasteCategory } from "@/lib/wasteCategories";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";

type TabId = "payments" | "collections";
type PaymentFilter = "ALL" | "DUE" | "PAID";

const KNOWN_PAYMENT_STATUSES = new Set(["COMPLETED", "PENDING", "FAILED", "CANCELLED"]);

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
  const categoryLabel = (category: string) =>
    isWasteCategory(category) ? tWaste(`${category}.label`) : category;

  const totalEarned = request.bidAmountsPerKg
    ? request.items.reduce(
        (sum, item) => sum + (item.exactWeightKg || 0) * (request.bidAmountsPerKg![item.category] || 0),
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
                  <span>{categoryLabel(item.category)}</span>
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
  const pickupStatusLabel = usePickupStatusLabel();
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

  const totalPaidAmount = React.useMemo(
    () =>
      payments
        .filter((p) => p.status === "COMPLETED")
        .reduce((sum, p) => sum + p.amount, 0),
    [payments],
  );
  const dueOrDisputedCount = React.useMemo(
    () => payments.filter((p) => p.status !== "COMPLETED").length,
    [payments],
  );
  const completedPaymentsCount = React.useMemo(
    () => payments.filter((p) => p.status === "COMPLETED").length,
    [payments],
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

  const categoryLabel = (category: string) =>
    isWasteCategory(category) ? tWaste(`${category}.label`) : category;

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
      <section className="rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#D7F0E3] p-5 sm:p-6 shadow-sm">
        <h1 className="font-heading text-h1 text-[#152822] tracking-tight">{t("title")}</h1>
        <p className="mt-1 max-w-2xl text-body-sm sm:text-body text-[#526B62]">{t("subtitle")}</p>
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
          className="grid grid-cols-2 gap-2 rounded-2xl border border-neutral-200 bg-white p-2 shadow-sm"
        >
          <button
            type="button"
            role="tab"
            id="collector-tab-payments"
            aria-selected={activeTab === "payments"}
            onClick={() => selectTab("payments")}
            className={cn(
              "flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-body-sm font-semibold transition-all",
              activeTab === "payments"
                ? "bg-role-collector-700 text-white shadow-sm"
                : "text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900",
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
              "flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-body-sm font-semibold transition-all",
              activeTab === "collections"
                ? "bg-role-collector-700 text-white shadow-sm"
                : "text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900",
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
          {/* 3 Clean KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-body-sm font-medium text-neutral-600">{t("kpis.totalPaid")}</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-50 text-success-700">
                  <Wallet className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 font-data text-data-xl font-bold tabular-nums text-neutral-900">
                ৳{intFmt.format(Math.round(totalPaidAmount))}
              </p>
            </div>

            <div
              className={cn(
                "rounded-2xl border p-5 shadow-sm",
                dueOrDisputedCount > 0
                  ? "border-warning-500/40 bg-warning-50/40"
                  : "border-neutral-200 bg-white",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-body-sm font-medium text-neutral-600">{t("kpis.dueOrDisputed")}</span>
                <span
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    dueOrDisputedCount > 0 ? "bg-warning-50 text-warning-700" : "bg-neutral-100 text-neutral-600",
                  )}
                >
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p
                className={cn(
                  "mt-3 font-data text-data-xl font-bold tabular-nums",
                  dueOrDisputedCount > 0 ? "text-warning-700" : "text-neutral-900",
                )}
              >
                {intFmt.format(dueOrDisputedCount)}
              </p>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-body-sm font-medium text-neutral-600">{t("kpis.completedCount")}</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-role-collector-50 text-role-collector-700">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 font-data text-data-xl font-bold tabular-nums text-neutral-900">
                {intFmt.format(completedPaymentsCount)}
              </p>
            </div>
          </div>

          {/* 3 Simple Filter Pills */}
          <div className="flex flex-wrap gap-2">
            {(["ALL", "DUE", "PAID"] as const).map((key) => {
              const selected = paymentFilter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPaymentFilter(key)}
                  className={cn(
                    "min-h-[48px] rounded-xl border px-4 text-body-sm font-semibold transition-colors",
                    selected
                      ? "border-role-collector-700 bg-role-collector-700 text-white"
                      : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50",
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
            <section className="flex flex-col items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-neutral-200 bg-neutral-50 text-neutral-500">
                <Receipt className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-h4 font-semibold text-neutral-900">{t("empty.title")}</h2>
              <p className="max-w-sm text-body-sm text-neutral-600">{t("empty.description")}</p>
            </section>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
              <ul className="divide-y divide-neutral-200">
                {filteredPayments.map((payment) => {
                  const isCompleted = payment.status === "COMPLETED";
                  const isPending = payment.status === "PENDING";
                  const isOnline = payment.paymentMethod === "SSLCOMMERZ";
                  const awaitingCash = isAwaitingCashConfirmation(payment);
                  const hasCashDispute = Boolean(payment.cashDisputedAt) && !isCompleted;
                  const localizedStatus = KNOWN_PAYMENT_STATUSES.has(payment.status)
                    ? t(`statuses.${payment.status}`)
                    : payment.status;

                  return (
                    <li key={payment.id} className="flex flex-col gap-3 p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {payment.pickupId && (
                              <span className="font-data rounded-md bg-neutral-100 px-2 py-1 text-caption font-semibold text-neutral-800">
                                {orderNumber(payment.pickupId)}
                              </span>
                            )}
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-3 py-1 text-caption font-semibold",
                                isCompleted
                                  ? "border-success-500/30 bg-success-50 text-success-700"
                                  : isPending
                                    ? "border-warning-500/40 bg-warning-50 text-warning-700"
                                    : "border-error-500/30 bg-error-50 text-error-700",
                              )}
                            >
                              {awaitingCash ? t("row.awaitingConfirmation") : localizedStatus}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-caption font-medium text-neutral-700">
                              {isOnline ? (
                                <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                              ) : payment.paymentMethod === "NOT_SELECTED" ? (
                                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                              ) : (
                                <Banknote className="h-4 w-4 shrink-0" aria-hidden="true" />
                              )}
                              <span>
                                {isOnline
                                  ? t("row.methodOnline")
                                  : payment.paymentMethod === "NOT_SELECTED"
                                    ? t("row.methodNotSelected")
                                    : t("row.methodCash")}
                              </span>
                            </span>
                          </div>

                          <p className="text-body font-semibold text-neutral-900 truncate">
                            {t("row.toHousehold", { name: payment.customer.fullName })}
                          </p>
                          <p className="text-caption text-neutral-500">
                            {formatDateTime(payment.createdAt)}
                            {isOnline && payment.transactionId ? ` · ${payment.transactionId}` : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                          <span className="font-data text-data-xl font-bold tabular-nums text-neutral-900">
                            ৳{nf.format(payment.amount)}
                          </span>

                          {!isCompleted && !awaitingCash && payment.pickupId && (
                            <button
                              type="button"
                              onClick={() =>
                                setPayTarget({ pickupId: payment.pickupId!, amount: payment.amount })
                              }
                              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-role-collector-700 px-5 text-body-sm font-semibold text-white transition-colors hover:bg-role-collector-900"
                            >
                              <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>{t("row.payNow")}</span>
                            </button>
                          )}

                          {isCompleted && payment.pickupId && (
                            <button
                              type="button"
                              onClick={() => setReceiptPickupId(payment.pickupId)}
                              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50"
                            >
                              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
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

          {hasMorePayments && (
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
            <section className="flex flex-col items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center shadow-sm">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-success-500/20 bg-success-50 text-success-700">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="font-heading text-h4 font-semibold text-neutral-900">{tHist("empty.title")}</h2>
              <p className="max-w-sm text-body-sm text-neutral-600">{tHist("empty.description")}</p>
            </section>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
              <ul className="divide-y divide-neutral-200">
                {historyRequests.map((req) => {
                  const totalEarned = req.bidAmountsPerKg
                    ? req.items.reduce(
                        (sum, item) =>
                          sum + (item.exactWeightKg || 0) * (req.bidAmountsPerKg![item.category] || 0),
                        0,
                      )
                    : 0;
                  const weightLabel = formatEstimatedWeightRange(
                    req.estimatedMinKg,
                    req.estimatedMaxKg,
                    req.items,
                  );

                  return (
                    <li
                      key={req.id}
                      className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-data rounded-md bg-neutral-100 px-2 py-1 text-caption font-semibold text-neutral-800">
                            {orderNumber(req.id)}
                          </span>
                          <span className="inline-flex items-center rounded-full border border-success-500/30 bg-success-50 px-3 py-1 text-caption font-semibold text-success-700">
                            {pickupStatusLabel.COMPLETED}
                          </span>
                          {totalEarned > 0 && (
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full border px-3 py-1 text-caption font-semibold",
                                req.hasPayment
                                  ? "border-success-500/30 bg-success-50 text-success-700"
                                  : "border-warning-500/40 bg-warning-50 text-warning-700",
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

                        <p className="text-body font-semibold text-neutral-900 truncate">
                          {formatAddressParts(req.pickupFormattedAddress, req.serviceArea).title ||
                            tHist("card.areaProtected")}
                        </p>

                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-body-sm text-neutral-600">
                          <span>{formatShortDate(req.updatedAt)}</span>
                          <span>·</span>
                          <span className="inline-flex flex-wrap items-center gap-1.5">
                            {req.items.map((item, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1 rounded-full border border-[#DFECE5] bg-[#F7FCF9] px-2.5 py-0.5 text-caption font-semibold text-[#152822]"
                              >
                                <MaterialCategorySticker category={item.category} className="h-4 w-5 shrink-0" />
                                <span>{categoryLabel(item.category)}</span>
                              </span>
                            ))}
                          </span>
                          {weightLabel ? <span>· {weightLabel}</span> : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                        <span className="font-data text-data-lg font-bold tabular-nums text-neutral-900">
                          {totalEarned > 0 ? `৳${nf.format(totalEarned)}` : tHist("card.na")}
                        </span>

                        <div className="flex flex-wrap items-center gap-2">
                          {totalEarned > 0 && !req.hasPayment && !req.cashAwaitingConfirmation && (
                            <button
                              type="button"
                              onClick={() => setPayTarget({ pickupId: req.id, amount: totalEarned })}
                              className="min-h-[48px] rounded-xl bg-role-collector-700 px-4 text-body-sm font-semibold text-white transition-colors hover:bg-role-collector-900"
                            >
                              {tHist("modal.makePayment")}
                            </button>
                          )}

                          {req.hasPayment && (
                            <button
                              type="button"
                              onClick={() => setReceiptPickupId(req.id)}
                              className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-900 transition-colors hover:bg-neutral-50"
                            >
                              {tHist("modal.viewReceipt")}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedRequest(req)}
                            className="min-h-[48px] rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
                          >
                            {tHist("card.viewDetails")}
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {hasMoreHistory && (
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
  return (
    <React.Suspense fallback={<PageSkeleton label="Loading" />}>
      <CollectorMoneyAndJobsContent />
    </React.Suspense>
  );
}
