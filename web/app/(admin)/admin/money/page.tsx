"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpDown,
  Banknote,
  Download,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  downloadAdminPaymentsCsv,
  getAdminPayments,
  resolveCashDispute,
  type AdminCashDisputeAction,
  type AdminPaymentItem,
  type AdminPaymentMethodFilter,
  type AdminPaymentsSummary,
  type AdminPaymentStatusFilter,
} from "@/lib/api/admin";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { resolveApiError } from "@/lib/apiError";
import { orderNumber } from "@/lib/orderNumber";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { Modal } from "@/components/Modal";
import { PageContainer } from "@/components/PageContainer";
import { portalType } from "@/components/portalType";
import { PaymentHistorySkeleton } from "@/components/PaymentHistorySkeleton";
import {
  formatAdminDateTime,
  formatAdminNumber,
  formatCurrencyBdt,
  paymentStatusTone,
} from "../_lib/format";

const LEDGER_STATUS_FILTERS: readonly AdminPaymentStatusFilter[] = [
  "COMPLETED",
  "PENDING",
  "FAILED",
  "CANCELLED",
];

const METHOD_FILTERS: readonly AdminPaymentMethodFilter[] = [
  "ONLINE",
  "COD",
  "NOT_SELECTED",
];

const KNOWN_PAYMENT_STATUSES = new Set([
  "COMPLETED",
  "PENDING",
  "FAILED",
  "CANCELLED",
  "REFUNDED",
]);

const KNOWN_PAYMENT_METHODS = new Set([
  "SSLCOMMERZ",
  "CARD",
  "MOBILE_BANKING",
  "COD",
  "CASH",
  "NOT_SELECTED",
]);

type SortField = "createdAt" | "amount" | "status";
type SortDirection = "asc" | "desc";

function MoneySearchForm({
  initialValue,
  placeholder,
  ariaLabel,
  submitLabel,
  onSubmitSearch,
}: {
  initialValue: string;
  placeholder: string;
  ariaLabel: string;
  submitLabel: string;
  onSubmitSearch: (value: string) => void;
}) {
  const [draft, setDraft] = React.useState(initialValue);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmitSearch(draft.trim());
      }}
      className="relative w-full sm:w-72"
      role="search"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-10 w-full rounded-full border border-neutral-200 bg-white pl-9 pr-3 text-body-sm text-neutral-900 outline-none focus:border-[#147D64] focus:ring-2 focus:ring-[#147D64]/15"
      />
      <button type="submit" className="sr-only">{submitLabel}</button>
    </form>
  );
}

function MoneyContent() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations("adminPayments");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const rawStatus = searchParams.get("status") ?? "";
  const gatewayBanner =
    rawStatus === "success" || rawStatus === "fail" || rawStatus === "cancel" ? rawStatus : null;

  const statusFilter: "ALL" | AdminPaymentStatusFilter = LEDGER_STATUS_FILTERS.includes(
    rawStatus as AdminPaymentStatusFilter,
  )
    ? (rawStatus as AdminPaymentStatusFilter)
    : "ALL";

  const rawMethod = searchParams.get("paymentMethod") ?? "";
  const methodFilter: "ALL" | AdminPaymentMethodFilter = METHOD_FILTERS.includes(
    rawMethod as AdminPaymentMethodFilter,
  )
    ? (rawMethod as AdminPaymentMethodFilter)
    : "ALL";

  const disputedOnly = searchParams.get("disputed") === "true";
  const committedSearch = searchParams.get("search") ?? "";
  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";
  const hasInvalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const [summary, setSummary] = React.useState<AdminPaymentsSummary | null>(null);
  const [sortField, setSortField] = React.useState<SortField>("createdAt");
  const [sortDirection, setSortDirection] = React.useState<SortDirection>("desc");

  const [isExporting, setIsExporting] = React.useState(false);
  const [actionError, setActionError] = React.useState<string | null>(null);
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
  const successTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const [disputeTarget, setDisputeTarget] = React.useState<AdminPaymentItem | null>(null);
  const [disputeAction, setDisputeAction] = React.useState<AdminCashDisputeAction>("MARK_PAID");
  const [disputeReason, setDisputeReason] = React.useState("");
  const [isResolvingDispute, setIsResolvingDispute] = React.useState(false);
  const [modalError, setModalError] = React.useState<string | null>(null);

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
        if (!val || val === "ALL") {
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

  const fetchPage = React.useCallback(
    (cursor: string | undefined) => {
      if (hasInvalidDateRange) {
        return Promise.resolve({ items: [] as AdminPaymentItem[], nextCursor: null }).then(
          (empty) => {
            setSummary(null);
            return empty;
          },
        );
      }
      return getAdminPayments({
        cursor,
        limit: 30,
        search: committedSearch || undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        paymentMethod: methodFilter === "ALL" ? undefined : methodFilter,
        disputed: disputedOnly ? "true" : undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      }).then((res) => {
        if (!cursor) {
          setSummary(res.summary);
        }
        return { items: res.items, nextCursor: res.nextCursor };
      });
    },
    [
      committedSearch,
      dateFrom,
      dateTo,
      disputedOnly,
      hasInvalidDateRange,
      methodFilter,
      statusFilter,
    ],
  );

  const {
    items: payments,
    isInitialLoading,
    isLoading: isLoadingMore,
    hasMore,
    loadMore,
    reload,
    error: loadError,
  } = useCursorPagination(fetchPage, { refreshOnFocus: true });

  const sortedPayments = React.useMemo(() => {
    if (sortField === "createdAt" && sortDirection === "desc") {
      return payments;
    }
    const copy = [...payments];
    const dir = sortDirection === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      if (sortField === "amount") {
        return (a.amount - b.amount) * dir;
      }
      if (sortField === "status") {
        return a.status.localeCompare(b.status) * dir;
      }
      return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * dir;
    });
    return copy;
  }, [payments, sortDirection, sortField]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection(field === "amount" ? "desc" : "asc");
    }
  };

  const hasActiveFilters = Boolean(
    committedSearch ||
      statusFilter !== "ALL" ||
      methodFilter !== "ALL" ||
      disputedOnly ||
      dateFrom ||
      dateTo,
  );

  const formatMoney = (amount: number) =>
    formatCurrencyBdt(amount, locale, Number.isInteger(amount) ? 0 : 2);

  const getStatusLabel = (status: string) =>
    KNOWN_PAYMENT_STATUSES.has(status)
      ? t(`paymentStatuses.${status}` as Parameters<typeof t>[0])
      : status;

  const getMethodLabel = (method: string) =>
    KNOWN_PAYMENT_METHODS.has(method)
      ? t(`paymentMethods.${method}` as Parameters<typeof t>[0])
      : method;

  const handleExportCsv = async () => {
    if (hasInvalidDateRange) {
      setActionError(t("filters.invalidDateRange"));
      return;
    }
    setIsExporting(true);
    setActionError(null);
    try {
      await downloadAdminPaymentsCsv({
        search: committedSearch || undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        paymentMethod: methodFilter === "ALL" ? undefined : methodFilter,
        disputed: disputedOnly ? "true" : undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
      showSuccess(t("messages.exportReady"));
    } catch (err: unknown) {
      setActionError(resolveApiError(err, tErrors, tFields, t("errors.exportFailed")));
    } finally {
      setIsExporting(false);
    }
  };

  const openDisputeModal = (payment: AdminPaymentItem) => {
    setDisputeTarget(payment);
    setDisputeAction("MARK_PAID");
    setDisputeReason("");
    setModalError(null);
  };

  const handleResolveDispute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!disputeTarget) return;

    setIsResolvingDispute(true);
    setModalError(null);
    setActionError(null);
    try {
      await resolveCashDispute(
        disputeTarget.id,
        disputeAction,
        disputeReason.trim() || undefined,
      );
      showSuccess(
        disputeAction === "MARK_PAID"
          ? t("messages.disputeMarkedPaid")
          : t("messages.disputeReopened"),
      );
      setDisputeTarget(null);
      setDisputeReason("");
      void reload();
    } catch (err: unknown) {
      setModalError(resolveApiError(err, tErrors, tFields, t("errors.resolveFailed")));
    } finally {
      setIsResolvingDispute(false);
    }
  };

  const statusOptions = [
    { value: "ALL", label: t("filters.statusAll") },
    ...LEDGER_STATUS_FILTERS.map((st) => ({ value: st, label: getStatusLabel(st) })),
  ];

  const methodOptions = [
    { value: "ALL", label: t("filters.methodAll") },
    { value: "ONLINE", label: t("filters.methodOnline") },
    { value: "COD", label: t("filters.methodCod") },
    { value: "NOT_SELECTED", label: t("filters.methodNotSelected") },
  ];

  const disputeOptions = [
    { value: "ALL", label: t("filters.disputeAll") },
    { value: "true", label: t("filters.disputeOnly") },
  ];

  const errorBanner = hasInvalidDateRange
    ? t("filters.invalidDateRange")
    : actionError ?? (loadError ? loadError.message || t("loadError") : null);

  const hasOpenDisputeRow = sortedPayments.some((p) => Boolean(p.cashDisputedAt) && p.status !== "COMPLETED");
  const sortHead = (field: SortField, label: string, right = false) => (
    <th
      scope="col"
      aria-sort={sortField === field ? (sortDirection === "asc" ? "ascending" : "descending") : "none"}
      className={cn("px-4 py-2.5", right && "text-right")}
    >
      <button
        type="button"
        onClick={() => toggleSort(field)}
        className={cn("inline-flex items-center gap-1 font-semibold hover:text-neutral-900", right && "ml-auto", sortField === field && "text-neutral-800")}
      >
        <span>{label}</span>
        <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </th>
  );
  const banner = (cls: string, text: string, role: "status" | "alert" = "status") => (
    <div role={role} className={cn("mb-4 rounded-2xl px-4 py-2.5 text-body-sm font-semibold", cls)}>{text}</div>
  );
  const statusTag = (status: string) => (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-caption font-semibold",
        paymentStatusTone(status) === "success"
          ? "bg-[#EAF7F0] text-[#147D64]"
          : paymentStatusTone(status) === "error"
            ? "bg-error-50 text-error-700"
            : paymentStatusTone(status) === "warning"
              ? "bg-warning-50 text-warning-700"
              : "bg-neutral-100 text-neutral-600",
      )}
    >
      {getStatusLabel(status)}
    </span>
  );
  const orderCell = (p: AdminPaymentItem) =>
    p.pickupId ? (
      <Link href={`/admin/pickups?id=${encodeURIComponent(p.pickupId)}`} className="font-semibold text-neutral-900 hover:text-[#147D64] hover:underline">
        {orderNumber(p.pickupId)}
      </Link>
    ) : (
      <span className="font-semibold text-neutral-900">{orderNumber(p.id)}</span>
    );
  const personLink = (id: string, name: string, tab: "households" | "collectors") => (
    <Link href={`/admin/people?tab=${tab}&id=${encodeURIComponent(id)}`} className="font-medium text-neutral-900 hover:text-[#147D64] hover:underline">
      {name}
    </Link>
  );
  const resolveBtn = (p: AdminPaymentItem) => (
    <button
      type="button"
      onClick={() => openDisputeModal(p)}
      className="inline-flex min-h-[36px] items-center rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white hover:bg-[#0F6550]"
    >
      {t("table.resolveDispute")}
    </button>
  );

  return (
    <PageContainer className="py-8 lg:py-10 max-w-7xl">
      <section className={cn(portalType.headerCard, "mb-6")}>
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{t("pageTitle")}</h1>
            <p className={portalType.pageIntro}>{t("pageSubtitle")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportCsv()}
              disabled={isExporting || hasInvalidDateRange}
              title={t("exportHint")}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-neutral-700 transition-colors hover:border-[#147D64] hover:text-[#147D64] disabled:opacity-60"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              {isExporting ? t("exporting") : t("exportCsv")}
            </button>
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                void reload();
              }}
              disabled={isInitialLoading}
              aria-label={t("refresh")}
              title={t("refresh")}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
            >
              <RefreshCw className={cn("h-4 w-4", isInitialLoading && "animate-spin")} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {gatewayBanner === "success" && banner("bg-[#EAF7F0] text-[#147D64]", t("statusBanners.success"))}
      {gatewayBanner === "fail" && banner("bg-error-50 text-error-700", t("statusBanners.fail"), "alert")}
      {gatewayBanner === "cancel" && banner("bg-warning-50 text-warning-700", t("statusBanners.cancel"))}
      {successMsg && banner("bg-[#EAF7F0] text-[#147D64]", successMsg)}
      {errorBanner && <ErrorBanner className="mb-4">{errorBanner}</ErrorBanner>}

      {/* Numbers */}
      {summary && (
        <section
          aria-label={t("summary.ariaLabel")}
          className="mb-6 grid grid-cols-2 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm lg:grid-cols-4"
        >
          <div className="px-5 py-4 sm:px-6">
            <p className={portalType.statLabel}>{t("summary.totalRecords")}</p>
            <p className={cn(portalType.statValue, "text-neutral-900")}>{formatAdminNumber(summary.totalCount, locale)}</p>
          </div>
          <div className="border-l border-neutral-100 px-5 py-4 sm:px-6">
            <p className={portalType.statLabel}>{t("summary.completed")}</p>
            <p className={cn(portalType.statValue, "text-[#147D64]")}>{formatMoney(summary.completedBdt)}</p>
            <p className="text-caption text-neutral-500">{t("summary.paymentsCount", { count: summary.completedCount })}</p>
          </div>
          <div className="border-t border-neutral-100 px-5 py-4 sm:px-6 lg:border-l lg:border-t-0">
            <p className={portalType.statLabel}>{t("summary.pending")}</p>
            <p className={cn(portalType.statValue, summary.pendingBdt > 0 ? "text-warning-700" : "text-neutral-900")}>{formatMoney(summary.pendingBdt)}</p>
            <p className="text-caption text-neutral-500">{t("summary.paymentsCount", { count: summary.pendingCount })}</p>
          </div>
          <button
            type="button"
            onClick={() => updateUrlParams({ disputed: disputedOnly ? null : "true" })}
            aria-pressed={disputedOnly}
            className={cn(
              "border-l border-t border-neutral-100 px-5 py-4 text-left transition-colors sm:px-6 lg:border-t-0",
              disputedOnly ? "bg-error-50" : "hover:bg-[#FAFCFB]",
            )}
          >
            <p className={portalType.statLabel}>{t("summary.openDisputes")}</p>
            <p className={cn(portalType.statValue, summary.openDisputesCount > 0 ? "text-error-700" : "text-neutral-900")}>
              {formatAdminNumber(summary.openDisputesCount, locale)}
            </p>
            <p className={cn("text-caption", disputedOnly ? "font-semibold text-error-700" : "text-[#147D64]")}>
              {disputedOnly ? t("summary.showingDisputes") : t("summary.filterDisputesHint")}
            </p>
          </button>
        </section>
      )}

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <MoneySearchForm
          key={committedSearch}
          initialValue={committedSearch}
          placeholder={t("filters.searchPlaceholder")}
          ariaLabel={t("filters.searchLabel")}
          submitLabel={t("filters.apply")}
          onSubmitSearch={(value) => updateUrlParams({ search: value || null })}
        />
        <FilterPillSelect
          label={t("filters.statusLabel")}
          value={statusFilter}
          options={statusOptions}
          onChange={(value) => updateUrlParams({ status: value })}
          active={statusFilter !== "ALL"}
        />
        <FilterPillSelect
          label={t("filters.methodLabel")}
          value={methodFilter}
          options={methodOptions}
          onChange={(value) => updateUrlParams({ paymentMethod: value })}
          active={methodFilter !== "ALL"}
        />
        <label className="inline-flex h-10 items-center gap-2 rounded-full border border-neutral-200 bg-white pl-4 pr-2 text-body-sm">
          <span className="text-neutral-500">{t("filters.dateFrom")}</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => updateUrlParams({ dateFrom: e.target.value || null })}
            className="bg-transparent text-body-sm text-neutral-900 outline-none"
          />
        </label>
        <label className="inline-flex h-10 items-center gap-2 rounded-full border border-neutral-200 bg-white pl-4 pr-2 text-body-sm">
          <span className="text-neutral-500">{t("filters.dateTo")}</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => updateUrlParams({ dateTo: e.target.value || null })}
            className="bg-transparent text-body-sm text-neutral-900 outline-none"
          />
        </label>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => updateUrlParams({ search: null, status: null, paymentMethod: null, disputed: null, dateFrom: null, dateTo: null })}
            className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-body-sm font-semibold text-neutral-600 hover:bg-neutral-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            {t("filters.clear")}
          </button>
        )}
      </div>

      {isInitialLoading ? (
        <PaymentHistorySkeleton />
      ) : sortedPayments.length === 0 ? (
        <div className="flex items-start gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
          <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
          <div>
            <p className="text-body-sm font-semibold text-neutral-800">{t("empty.title")}</p>
            <p className="text-caption text-neutral-500">{t("empty.description")}</p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
          {/* Phone: rows */}
          <ul className="divide-y divide-neutral-100 md:hidden">
            {sortedPayments.map((p) => {
              const isOpenDispute = Boolean(p.cashDisputedAt) && p.status !== "COMPLETED";
              return (
                <li key={p.id} className={cn("px-5 py-3.5", isOpenDispute && "bg-error-50/40")}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 text-body-sm">
                      <p>{orderCell(p)}</p>
                      <p className="text-caption text-neutral-500">{formatAdminDateTime(p.createdAt, locale)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular-nums text-body-sm font-bold text-neutral-900">{formatMoney(p.amount)}</p>
                      {statusTag(p.status)}
                    </div>
                  </div>
                  <p className="mt-1 truncate text-caption text-neutral-700">
                    <span className="text-neutral-500">{t("table.household")}:</span> {personLink(p.customer.id, p.customer.fullName, "households")}
                    <span className="text-neutral-300"> · </span>
                    <span className="text-neutral-500">{t("table.collector")}:</span> {personLink(p.payer.id, p.payer.fullName, "collectors")}
                  </p>
                  <p className="truncate text-caption text-neutral-500">
                    {getMethodLabel(p.paymentMethod)}
                    {p.transactionId ? ` · ${p.transactionId}` : ""}
                  </p>
                  {isOpenDispute && (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1 text-caption font-semibold text-error-700">
                        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                        {t("table.disputeBadge", { count: p.cashRejectionCount })}
                      </span>
                      {resolveBtn(p)}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Tablet and up: table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-neutral-100 bg-neutral-50 text-caption text-neutral-500">
                  {sortHead("createdAt", t("table.orderAndDate"))}
                  <th scope="col" className="px-4 py-2.5 font-semibold">{t("table.household")}</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">{t("table.collector")}</th>
                  {sortHead("amount", t("table.amount"), true)}
                  {sortHead("status", t("table.status"))}
                  {hasOpenDisputeRow && <th scope="col" className="px-4 py-2.5 text-right font-semibold">{t("table.action")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-body-sm">
                {sortedPayments.map((p) => {
                  const isOpenDispute = Boolean(p.cashDisputedAt) && p.status !== "COMPLETED";
                  return (
                    <tr key={p.id} className={cn("transition-colors", isOpenDispute ? "bg-error-50/40" : "hover:bg-[#FAFCFB]")}>
                      <td className="whitespace-nowrap px-4 py-3 align-top">
                        {orderCell(p)}
                        <p className="text-caption text-neutral-500">{formatAdminDateTime(p.createdAt, locale)}</p>
                      </td>
                      <td className="max-w-[200px] px-4 py-3 align-top">
                        <p className="truncate">{personLink(p.customer.id, p.customer.fullName, "households")}</p>
                        <p className="truncate text-caption text-neutral-500">{p.customer.phone || p.customer.email}</p>
                      </td>
                      <td className="max-w-[200px] px-4 py-3 align-top">
                        <p className="truncate">{personLink(p.payer.id, p.payer.fullName, "collectors")}</p>
                        <p className="truncate text-caption text-neutral-500">{p.payer.phone || p.payer.email}</p>
                      </td>
<td className="px-4 py-3 text-right align-top">
                        <p className="whitespace-nowrap tabular-nums font-bold text-neutral-900">{formatMoney(p.amount)}</p>
                        <p className="whitespace-nowrap text-caption text-neutral-500">{getMethodLabel(p.paymentMethod)}</p>
                        {p.transactionId && (
                          <p className="ml-auto max-w-[140px] truncate text-caption text-neutral-400" title={p.transactionId}>
                            {p.transactionId}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 align-top">
                        {statusTag(p.status)}
                        {isOpenDispute && (
                          <p className="mt-1 flex items-center gap-1 text-caption font-semibold text-error-700">
                            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                            {t("table.disputeBadge", { count: p.cashRejectionCount })}
                          </p>
                        )}
                      </td>
                      {hasOpenDisputeRow && (
                        <td className="whitespace-nowrap px-4 py-3 text-right align-top">{isOpenDispute ? resolveBtn(p) : null}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {hasMore && (
            <div className="flex justify-center border-t border-neutral-100 py-2">
              <button
                type="button"
                onClick={loadMore}
                disabled={isLoadingMore}
                className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7] disabled:opacity-60"
              >
                {isLoadingMore ? tCommon("loadingMore") : tCommon("showMore")}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Cash Dispute Resolution Modal */}
      <Modal
        isOpen={disputeTarget !== null}
        onClose={() => {
          if (!isResolvingDispute) setDisputeTarget(null);
        }}
        title={t("disputeModal.title")}
        maxWidthClassName="max-w-lg"
      >
        {disputeTarget && (
          <form onSubmit={handleResolveDispute} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1 rounded-2xl bg-neutral-50 px-4 py-3 text-body-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-neutral-900">
                  {disputeTarget.pickupId
                    ? orderNumber(disputeTarget.pickupId)
                    : orderNumber(disputeTarget.id)}
                </span>
                <span className="tabular-nums font-bold text-neutral-900">
                  {formatMoney(disputeTarget.amount)}
                </span>
              </div>
              <p className="text-caption text-neutral-700">
                {t("disputeModal.partiesSummary", {
                  household: disputeTarget.customer.fullName,
                  collector: disputeTarget.payer.fullName,
                })}
              </p>
              <p className="text-caption font-semibold text-error-700">
                {t("disputeModal.rejectionSummary", {
                  count: disputeTarget.cashRejectionCount,
                  date: disputeTarget.cashDisputedAt
                    ? formatAdminDateTime(disputeTarget.cashDisputedAt, locale)
                    : "-",
                })}
              </p>
            </div>

            {modalError && <ErrorBanner>{modalError}</ErrorBanner>}

            <fieldset className="flex flex-col gap-2">
              <legend className="text-body-sm font-semibold text-neutral-900 mb-1">
                {t("disputeModal.decisionLabel")}
              </legend>
              {(["MARK_PAID", "REOPEN"] as const).map((option) => (
                <label
                  key={option}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border p-3 cursor-pointer transition-colors",
                    disputeAction === option
                      ? "border-[#147D64] bg-[#F4FBF7]"
                      : "border-neutral-200 bg-white hover:bg-neutral-50",
                  )}
                >
                  <input
                    type="radio"
                    name="disputeAction"
                    value={option}
                    checked={disputeAction === option}
                    onChange={() => setDisputeAction(option)}
                    disabled={isResolvingDispute}
                    className="mt-1 h-4 w-4 accent-[#147D64]"
                  />
                  <div className="min-w-0">
                    <div className="text-body-sm font-semibold text-neutral-900">
                      {option === "MARK_PAID"
                        ? t("disputeModal.markPaidLabel")
                        : t("disputeModal.reopenLabel")}
                    </div>
                    <p className="text-caption text-neutral-600 mt-1">
                      {option === "MARK_PAID"
                        ? t("disputeModal.markPaidHint")
                        : t("disputeModal.reopenHint")}
                    </p>
                  </div>
                </label>
              ))}
            </fieldset>

            <div>
              <label htmlFor="dispute-reason" className="block text-body-sm font-medium text-neutral-800 mb-1">
                {t("disputeModal.reasonLabel")}
              </label>
              <textarea
                id="dispute-reason"
                rows={3}
                maxLength={500}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder={t("disputeModal.reasonPlaceholder")}
                disabled={isResolvingDispute}
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-body-sm text-neutral-900 focus:border-[#147D64] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={isResolvingDispute}
                onClick={() => setDisputeTarget(null)}
                className="min-h-[40px] rounded-full bg-white"
              >
                {t("disputeModal.cancel")}
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isResolvingDispute}
                className="min-h-[40px] rounded-full bg-[#147D64] hover:bg-[#0F6550]"
              >
                {isResolvingDispute ? t("disputeModal.submitting") : t("disputeModal.submit")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </PageContainer>
  );
}

export default function AdminMoneyPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });

  if (isAuthLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <PaymentHistorySkeleton />
      </PageContainer>
    );
  }

  if (!user || user.role !== "ADMIN") return null;

  return (
    <React.Suspense
      fallback={
        <PageContainer className="py-8 lg:py-10 max-w-7xl">
          <PaymentHistorySkeleton />
        </PageContainer>
      }
    >
      <MoneyContent />
    </React.Suspense>
  );
}
