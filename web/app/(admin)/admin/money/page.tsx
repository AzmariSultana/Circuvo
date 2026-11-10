"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpDown,
  Banknote,
  Download,
  ExternalLink,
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
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { Input } from "@/components/Input";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { Modal } from "@/components/Modal";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { PaymentHistorySkeleton } from "@/components/PaymentHistorySkeleton";
import { StatusPill } from "@/components/StatusPill";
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
      className="flex flex-1 min-w-[240px] max-w-md items-center gap-2"
    >
      <Input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        icon={<Search className="h-4 w-4 text-neutral-400" />}
        wrapperClassName="flex-1"
        className="min-h-[48px]"
      />
      <Button type="submit" variant="secondary" className="min-h-[48px] bg-white shrink-0">
        {submitLabel}
      </Button>
    </form>
  );
}

function MoneyContent() {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useTranslations("adminPayments");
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

  return (
    <PageContainer className="py-8 lg:py-10 max-w-7xl">
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)] flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="max-w-2xl">
          <PageHeader title={t("pageTitle")} subtitle={t("pageSubtitle")} className="mb-0" />
        </div>
        <div className="flex flex-col sm:items-end gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              className="min-h-[48px] bg-white gap-2"
              onClick={() => void handleExportCsv()}
              disabled={isExporting || hasInvalidDateRange}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isExporting ? t("exporting") : t("exportCsv")}</span>
            </Button>
            <Button
              variant="secondary"
              className="min-h-[48px] bg-white gap-2"
              onClick={() => {
                setActionError(null);
                void reload();
              }}
              disabled={isInitialLoading}
            >
              <RefreshCw
                className={cn("h-4 w-4", isInitialLoading && "animate-spin")}
                aria-hidden="true"
              />
              <span>{t("refresh")}</span>
            </Button>
          </div>
          <p className="text-caption text-neutral-600">{t("exportHint")}</p>
        </div>
      </div>

      {gatewayBanner === "success" && (
        <div role="status" className="mb-6 bg-success-50 text-success-700 p-4 rounded-xl border border-success-500">
          {t("statusBanners.success")}
        </div>
      )}
      {gatewayBanner === "fail" && (
        <div role="alert" className="mb-6 bg-error-50 text-error-700 p-4 rounded-xl border border-error-500">
          {t("statusBanners.fail")}
        </div>
      )}
      {gatewayBanner === "cancel" && (
        <div role="status" className="mb-6 bg-warning-50 text-warning-700 p-4 rounded-xl border border-warning-500">
          {t("statusBanners.cancel")}
        </div>
      )}

      {successMsg && (
        <div role="status" className="mb-6 bg-success-50 text-success-700 p-4 rounded-xl border border-success-500 font-medium">
          {successMsg}
        </div>
      )}
      {errorBanner && <ErrorBanner className="mb-6">{errorBanner}</ErrorBanner>}

      {/* SQL Summary Strip */}
      {summary && (
        <section aria-label={t("summary.ariaLabel")} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="text-caption font-semibold text-neutral-600">{t("summary.totalRecords")}</div>
            <div className="font-data tabular-nums text-data-xl font-bold text-neutral-900 mt-1">
              {formatAdminNumber(summary.totalCount, locale)}
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="text-caption font-semibold text-neutral-600">{t("summary.completed")}</div>
            <div className="font-data tabular-nums text-data-xl font-bold text-success-700 mt-1">
              {formatMoney(summary.completedBdt)}
            </div>
            <div className="font-data tabular-nums text-caption text-neutral-600 mt-1">
              {t("summary.paymentsCount", { count: formatAdminNumber(summary.completedCount, locale) })}
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-white p-4">
            <div className="text-caption font-semibold text-neutral-600">{t("summary.pending")}</div>
            <div className="font-data tabular-nums text-data-xl font-bold text-warning-700 mt-1">
              {formatMoney(summary.pendingBdt)}
            </div>
            <div className="font-data tabular-nums text-caption text-neutral-600 mt-1">
              {t("summary.paymentsCount", { count: formatAdminNumber(summary.pendingCount, locale) })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => updateUrlParams({ disputed: disputedOnly ? null : "true" })}
            aria-pressed={disputedOnly}
            className={cn(
              "rounded-xl border p-4 text-left transition-colors min-h-[48px] focus-visible:outline-none focus-visible:shadow-focus",
              disputedOnly
                ? "border-error-500 bg-error-50"
                : summary.openDisputesCount > 0
                  ? "border-error-500 bg-white hover:bg-error-50"
                  : "border-neutral-200 bg-white hover:bg-neutral-50",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-caption font-semibold text-neutral-600">{t("summary.openDisputes")}</span>
              {summary.openDisputesCount > 0 && (
                <AlertTriangle className="h-4 w-4 text-error-700 shrink-0" aria-hidden="true" />
              )}
            </div>
            <div
              className={cn(
                "font-data tabular-nums text-data-xl font-bold mt-1",
                summary.openDisputesCount > 0 ? "text-error-700" : "text-neutral-900",
              )}
            >
              {formatAdminNumber(summary.openDisputesCount, locale)}
            </div>
            <div className="text-caption font-medium text-neutral-700 mt-1">
              {disputedOnly ? t("summary.showingDisputes") : t("summary.filterDisputesHint")}
            </div>
          </button>
        </section>
      )}

      {/* Filters Toolbar */}
      <div className="rounded-xl border border-neutral-200 bg-white p-4 mb-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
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

          <FilterPillSelect
            label={t("filters.disputeLabel")}
            value={disputedOnly ? "true" : "ALL"}
            options={disputeOptions}
            onChange={(value) => updateUrlParams({ disputed: value === "true" ? "true" : null })}
            active={disputedOnly}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-body-sm text-neutral-700">
            <span className="text-caption font-semibold text-neutral-600">{t("filters.dateFrom")}</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => updateUrlParams({ dateFrom: e.target.value || null })}
              className="min-h-[48px] rounded-lg border border-neutral-300 bg-white px-3 text-body-sm text-neutral-900 focus:border-primary-500 focus:outline-none focus-visible:shadow-focus"
            />
          </label>

          <label className="flex items-center gap-2 text-body-sm text-neutral-700">
            <span className="text-caption font-semibold text-neutral-600">{t("filters.dateTo")}</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => updateUrlParams({ dateTo: e.target.value || null })}
              className="min-h-[48px] rounded-lg border border-neutral-300 bg-white px-3 text-body-sm text-neutral-900 focus:border-primary-500 focus:outline-none focus-visible:shadow-focus"
            />
          </label>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              className="min-h-[48px] gap-1 text-neutral-700"
              onClick={() =>
                updateUrlParams({
                  search: null,
                  status: null,
                  paymentMethod: null,
                  disputed: null,
                  dateFrom: null,
                  dateTo: null,
                })
              }
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>{t("filters.clear")}</span>
            </Button>
          )}
        </div>
      </div>

      {isInitialLoading ? (
        <PaymentHistorySkeleton />
      ) : sortedPayments.length === 0 ? (
        <Card className="py-16 text-center flex flex-col items-center justify-center bg-white border border-dashed border-neutral-300 shadow-none rounded-xl">
          <Banknote className="w-12 h-12 text-neutral-400 mb-4" aria-hidden="true" />
          <p className="text-body font-medium text-neutral-900">{t("empty.title")}</p>
          <p className="text-body-sm text-neutral-600 mt-1 max-w-md">{t("empty.description")}</p>
        </Card>
      ) : (
        <>
          {/* Mobile (<md) compact ledger cards */}
          <div className="flex flex-col gap-3 md:hidden">
            {sortedPayments.map((p) => {
              const isOpenDispute = Boolean(p.cashDisputedAt) && p.status !== "COMPLETED";
              return (
                <div
                  key={p.id}
                  className={cn(
                    "rounded-xl border bg-white p-4 flex flex-col gap-3",
                    isOpenDispute ? "border-error-500" : "border-neutral-200",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      {p.pickupId ? (
                        <Link
                          href={`/admin/pickups?id=${encodeURIComponent(p.pickupId)}`}
                          className="font-data text-body font-bold text-role-admin-700 hover:underline inline-flex items-center gap-1"
                        >
                          <span>{orderNumber(p.pickupId)}</span>
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      ) : (
                        <div className="font-data text-body font-bold text-neutral-900">
                          {orderNumber(p.id)}
                        </div>
                      )}
                      <div className="text-caption text-neutral-600">
                        {formatAdminDateTime(p.createdAt, locale)}
                      </div>
                    </div>
                    <StatusPill tone={paymentStatusTone(p.status)}>
                      {getStatusLabel(p.status)}
                    </StatusPill>
                  </div>

                  {isOpenDispute && (
                    <div className="rounded-lg border border-error-500 bg-error-50 px-3 py-2 text-caption text-error-700 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {t("table.disputeBadge", { count: p.cashRejectionCount })}
                      </span>
                    </div>
                  )}

                  <dl className="grid grid-cols-2 gap-2 text-body-sm">
                    <div className="min-w-0">
                      <dt className="text-caption text-neutral-600">{t("table.household")}</dt>
                      <dd className="truncate font-medium">
                        <Link
                          href={`/admin/people?tab=households&id=${encodeURIComponent(p.customer.id)}`}
                          className="text-neutral-900 hover:text-role-admin-700 hover:underline"
                        >
                          {p.customer.fullName}
                        </Link>
                      </dd>
                      <dd className="text-caption text-neutral-600 truncate">
                        {p.customer.phone || p.customer.email}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-caption text-neutral-600">{t("table.collector")}</dt>
                      <dd className="truncate font-medium">
                        <Link
                          href={`/admin/people?tab=collectors&id=${encodeURIComponent(p.payer.id)}`}
                          className="text-neutral-900 hover:text-role-admin-700 hover:underline"
                        >
                          {p.payer.fullName}
                        </Link>
                      </dd>
                      <dd className="text-caption text-neutral-600 truncate">
                        {p.payer.phone || p.payer.email}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-3">
                    <div>
                      <div className="text-caption text-neutral-600">
                        {getMethodLabel(p.paymentMethod)}
                        {p.transactionId ? ` · ${p.transactionId}` : ""}
                      </div>
                      <div className="font-data tabular-nums text-body font-bold text-neutral-900">
                        {formatMoney(p.amount)}
                      </div>
                    </div>

                    {isOpenDispute ? (
                      <Button
                        variant="primary"
                        onClick={() => openDisputeModal(p)}
                        className="min-h-[48px] bg-role-admin-700 hover:bg-role-admin-900"
                      >
                        {t("table.resolveDispute")}
                      </Button>
                    ) : p.pickupId ? (
                      <Link
                        href={`/admin/pickups?id=${encodeURIComponent(p.pickupId)}`}
                        className="inline-flex min-h-[48px] items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50"
                      >
                        <span>{t("table.viewPickup")}</span>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop / Tablet (md+) Dense Sortable Table */}
          <div className="hidden md:block rounded-xl border border-neutral-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50 text-caption font-semibold uppercase text-neutral-600">
                    <th
                      scope="col"
                      aria-sort={
                        sortField === "createdAt"
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      className="px-4 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort("createdAt")}
                        className="inline-flex min-h-[48px] items-center gap-1 font-semibold uppercase hover:text-neutral-900"
                      >
                        <span>{t("table.orderAndDate")}</span>
                        <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3">
                      {t("table.household")}
                    </th>
                    <th scope="col" className="px-4 py-3">
                      {t("table.collector")}
                    </th>
                    <th scope="col" className="px-4 py-3 hidden lg:table-cell">
                      {t("table.methodAndTxn")}
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortField === "amount"
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      className="px-4 py-2 text-right"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort("amount")}
                        className="inline-flex min-h-[48px] items-center justify-end gap-1 font-semibold uppercase hover:text-neutral-900 ml-auto"
                      >
                        <span>{t("table.amount")}</span>
                        <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </th>
                    <th
                      scope="col"
                      aria-sort={
                        sortField === "status"
                          ? sortDirection === "asc"
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                      className="px-4 py-2"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSort("status")}
                        className="inline-flex min-h-[48px] items-center gap-1 font-semibold uppercase hover:text-neutral-900"
                      >
                        <span>{t("table.status")}</span>
                        <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      {t("table.action")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-body-sm">
                  {sortedPayments.map((p) => {
                    const isOpenDispute = Boolean(p.cashDisputedAt) && p.status !== "COMPLETED";
                    return (
                      <tr
                        key={p.id}
                        className={cn(
                          "transition-colors",
                          isOpenDispute ? "bg-error-50" : "hover:bg-neutral-50",
                        )}
                      >
                        <td className="px-4 py-3 align-top whitespace-nowrap">
                          {p.pickupId ? (
                            <Link
                              href={`/admin/pickups?id=${encodeURIComponent(p.pickupId)}`}
                              className="font-data tabular-nums font-bold text-role-admin-700 hover:underline inline-flex items-center gap-1"
                            >
                              <span>{orderNumber(p.pickupId)}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          ) : (
                            <span className="font-data tabular-nums font-bold text-neutral-900">
                              {orderNumber(p.id)}
                            </span>
                          )}
                          <div className="text-caption text-neutral-600 mt-1">
                            {formatAdminDateTime(p.createdAt, locale)}
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top max-w-[180px]">
                          <Link
                            href={`/admin/people?tab=households&id=${encodeURIComponent(p.customer.id)}`}
                            className="font-medium text-neutral-900 hover:text-role-admin-700 hover:underline block truncate"
                          >
                            {p.customer.fullName}
                          </Link>
                          <div className="text-caption text-neutral-600 truncate">
                            {p.customer.phone || p.customer.email}
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top max-w-[180px]">
                          <Link
                            href={`/admin/people?tab=collectors&id=${encodeURIComponent(p.payer.id)}`}
                            className="font-medium text-neutral-900 hover:text-role-admin-700 hover:underline block truncate"
                          >
                            {p.payer.fullName}
                          </Link>
                          <div className="text-caption text-neutral-600 truncate">
                            {p.payer.phone || p.payer.email}
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top hidden lg:table-cell max-w-[200px]">
                          <div className="font-medium text-neutral-900">
                            {getMethodLabel(p.paymentMethod)}
                          </div>
                          {p.transactionId && (
                            <div className="font-data text-caption text-neutral-600 truncate">
                              {p.transactionId}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top text-right whitespace-nowrap font-data tabular-nums font-bold text-neutral-900">
                          {formatMoney(p.amount)}
                        </td>

                        <td className="px-4 py-3 align-top">
                          <StatusPill tone={paymentStatusTone(p.status)}>
                            {getStatusLabel(p.status)}
                          </StatusPill>
                          {isOpenDispute && (
                            <div className="mt-1 flex items-center gap-1 text-caption font-semibold text-error-700">
                              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{t("table.disputeBadge", { count: p.cashRejectionCount })}</span>
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                          {isOpenDispute ? (
                            <Button
                              variant="primary"
                              onClick={() => openDisputeModal(p)}
                              className="min-h-[48px] bg-role-admin-700 hover:bg-role-admin-900"
                            >
                              {t("table.resolveDispute")}
                            </Button>
                          ) : p.pickupId ? (
                            <Link
                              href={`/admin/pickups?id=${encodeURIComponent(p.pickupId)}`}
                              className="inline-flex min-h-[48px] items-center gap-1 rounded-lg border border-neutral-300 bg-white px-3 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50"
                            >
                              <span>{t("table.viewPickup")}</span>
                            </Link>
                          ) : (
                            <span className="text-caption text-neutral-500">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {hasMore && (
            <div className="flex justify-center mt-6">
              <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
            </div>
          )}
        </>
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
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 flex flex-col gap-1 text-body-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-data font-bold text-neutral-900">
                  {disputeTarget.pickupId
                    ? orderNumber(disputeTarget.pickupId)
                    : orderNumber(disputeTarget.id)}
                </span>
                <span className="font-data tabular-nums font-bold text-neutral-900">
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
                    "flex min-h-[48px] items-start gap-3 rounded-xl border p-3 cursor-pointer transition-colors",
                    disputeAction === option
                      ? "border-role-admin-700 bg-role-admin-50"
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
                    className="mt-1 h-4 w-4 text-role-admin-700 focus:ring-role-admin-500"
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
                className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-body-sm text-neutral-900 focus:border-primary-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                disabled={isResolvingDispute}
                onClick={() => setDisputeTarget(null)}
                className="min-h-[48px] bg-white"
              >
                {t("disputeModal.cancel")}
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isResolvingDispute}
                className="min-h-[48px] bg-role-admin-700 hover:bg-role-admin-900"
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
