"use client";

import { itemKey, useMaterialName } from "@/lib/materials";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ClipboardList,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  getAdminPickups,
  type AdminPickupAttentionPreset,
  type AdminPickupListItem,
  type OverviewCity,
} from "@/lib/api/admin";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { useIsLargeScreen } from "@/hooks/useIsLargeScreen";
import { orderNumber } from "@/lib/orderNumber";
import { cn } from "@/lib/utils";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { Modal } from "@/components/Modal";
import { PageContainer } from "@/components/PageContainer";
import { portalType } from "@/components/portalType";
import {
  formatAdminDate,
  formatAdminNumber,
  formatCurrencyBdt,
  pickupStatusTone,
} from "../_lib/format";
import { PickupDetailPanel } from "./_components/PickupDetailPanel";
import { AdminHandoversView, type HandoverStatusFilter } from "./_components/AdminHandoversView";

const PICKUP_STATUSES = [
  "PENDING",
  "ASSIGNED",
  "EN_ROUTE",
  "ARRIVED",
  "VERIFYING_WEIGHTS",
  "COMPLETED",
  "CANCELLED",
] as const;

function toneCls(tone: string): string {
  return tone === "success"
    ? "bg-[#EAF7F0] text-[#147D64]"
    : tone === "error"
      ? "bg-error-50 text-error-700"
      : tone === "warning"
        ? "bg-warning-50 text-warning-700"
        : tone === "info"
          ? "bg-info-50 text-info-700"
          : "bg-neutral-100 text-neutral-600";
}

const HANDOVER_STATUSES: HandoverStatusFilter[] = ["ALL", "PENDING", "ACCEPTED", "REJECTED"];

const KNOWN_CATEGORIES = new Set([
  "PLASTIC",
  "PAPER",
  "ORGANIC",
  "GLASS",
  "METAL",
  "ELECTRONIC",
  "MIXED",
  "OTHER",
]);

function SearchFilterForm({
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

function AdminPickupsLedgerView({
  cityFilter,
  committedSearch,
  searchParams,
  updateUrlParams,
}: {
  cityFilter: OverviewCity;
  committedSearch: string;
  searchParams: ReturnType<typeof useSearchParams>;
  updateUrlParams: (patch: Record<string, string | null>) => void;
}) {
  const locale = useLocale();
  const isLargeScreen = useIsLargeScreen();
  const t = useTranslations("adminPickups");
  const tStatus = useTranslations("pickupStatus");
  const tCommon = useTranslations("common");

  const rawStatus = searchParams.get("status") ?? "";
  const statusFilter = PICKUP_STATUSES.includes(rawStatus as (typeof PICKUP_STATUSES)[number])
    ? rawStatus
    : "ALL";

  const rawAttention = searchParams.get("attention");
  const attentionFilter: "ALL" | AdminPickupAttentionPreset =
    rawAttention === "waitingNoOffer24h" || rawAttention === "pastDateIncomplete"
      ? rawAttention
      : "ALL";

  const dateFrom = searchParams.get("dateFrom") ?? "";
  const dateTo = searchParams.get("dateTo") ?? "";
  const selectedId = searchParams.get("id");

  const hasInvalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const fetchPage = React.useCallback(
    (cursor: string | undefined) => {
      if (hasInvalidDateRange) {
        return Promise.resolve({ items: [] as AdminPickupListItem[], nextCursor: null });
      }
      return getAdminPickups({
        cursor,
        limit: 30,
        search: committedSearch || undefined,
        status: statusFilter === "ALL" ? undefined : statusFilter,
        city: cityFilter,
        attention: attentionFilter === "ALL" ? undefined : attentionFilter,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
    },
    [
      attentionFilter,
      cityFilter,
      committedSearch,
      dateFrom,
      dateTo,
      hasInvalidDateRange,
      statusFilter,
    ],
  );

  const {
    items: pickups,
    isInitialLoading,
    isLoading: isLoadingMore,
    hasMore,
    loadMore,
    reload,
    error: loadError,
  } = useCursorPagination(fetchPage, { refreshOnFocus: true });

  const hasActiveFilters = Boolean(
    committedSearch ||
      statusFilter !== "ALL" ||
      cityFilter !== "ALL" ||
      attentionFilter !== "ALL" ||
      dateFrom ||
      dateTo,
  );

  const getStatusLabel = (status: string) =>
    PICKUP_STATUSES.includes(status as (typeof PICKUP_STATUSES)[number])
      ? tStatus(status as Parameters<typeof tStatus>[0])
      : status;

  const materialName = useMaterialName();
  const formatItemsSummary = (items: AdminPickupListItem["items"]) => {
    const names = items.map((item) => materialName(itemKey(item)));
    return Array.from(new Set(names)).join(", ");
  };

  const formatWeightSummary = (pickup: AdminPickupListItem) => {
    if (pickup.weightRecord?.exactWeightKg != null) {
      return t("table.exactKg", {
        kg: formatAdminNumber(pickup.weightRecord.exactWeightKg, locale, 1),
      });
    }
    if (pickup.weightRecord) {
      return t("table.estKg", {
        min: formatAdminNumber(pickup.weightRecord.estimatedMinKg, locale, 1),
        max: formatAdminNumber(pickup.weightRecord.estimatedMaxKg, locale, 1),
      });
    }
    return "-";
  };

  const renderAttentionBadges = (pickup: AdminPickupListItem) => {
    const flags = pickup.attentionFlags;
    const badges: { key: string; label: string; tone: "warning" | "error" | "info" }[] = [];
    if (pickup.isPhoneOrder) {
      badges.push({ key: "phone", label: t("table.phoneOrderBadge"), tone: "info" });
    }
    if (flags.cashDisputed) {
      badges.push({ key: "cash", label: t("table.cashDisputedBadge"), tone: "error" });
    }
    if (flags.weightDisputed && pickup.weightRecord) {
      badges.push({
        key: "weight",
        label: t("table.weightRejectedBadge", {
          count: pickup.weightRecord.rejectionCount,
        }),
        tone: "warning",
      });
    }
    if (flags.stoppedByCollector) {
      badges.push({ key: "stopped", label: t("table.stoppedBadge"), tone: "error" });
    }
    if (flags.pastDateIncomplete) {
      badges.push({ key: "past", label: t("table.pastDateBadge"), tone: "error" });
    }
    if (flags.waitingNoOffer24h) {
      badges.push({ key: "noOffer", label: t("table.noOfferBadge"), tone: "warning" });
    }
    if (badges.length === 0) return null;

    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {badges.map((b) => (
          <span
            key={b.key}
            className={cn(
              "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
              b.tone === "error" ? "bg-error-50 text-error-700" : b.tone === "info" ? "bg-info-50 text-info-700" : "bg-warning-50 text-warning-700",
            )}
          >
            {b.label}
          </span>
        ))}
      </div>
    );
  };

  const statusOptions = [
    { value: "ALL", label: t("filters.statusAll") },
    ...PICKUP_STATUSES.map((st) => ({ value: st, label: getStatusLabel(st) })),
  ];

  const cityOptions = [
    { value: "ALL", label: t("filters.cityAll") },
    { value: "DNCC", label: t("filters.cityDncc") },
    { value: "DSCC", label: t("filters.cityDscc") },
    { value: "NONE", label: t("filters.cityNone") },
  ];

  const attentionOptions = [
    { value: "ALL", label: t("filters.attentionAll") },
    { value: "waitingNoOffer24h", label: t("filters.waitingNoOffer24h") },
    { value: "pastDateIncomplete", label: t("filters.pastDateIncomplete") },
  ];

  const errorBannerText = hasInvalidDateRange
    ? t("filters.invalidDateRange")
    : loadError
      ? t("errors.loadFailed")
      : null;

  const hasSidePanel = isLargeScreen && Boolean(selectedId);

  return (
    <>
      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <SearchFilterForm
          key={committedSearch}
          initialValue={committedSearch}
          placeholder={t("searchPlaceholder")}
          ariaLabel={t("filters.searchLabel")}
          submitLabel={t("filters.apply")}
          onSubmitSearch={(value) => updateUrlParams({ search: value || null })}
        />
        <FilterPillSelect
          label={t("filters.attentionLabel")}
          value={attentionFilter}
          options={attentionOptions}
          onChange={(value) => updateUrlParams({ attention: value })}
          active={attentionFilter !== "ALL"}
        />
        <FilterPillSelect
          label={t("filters.statusLabel")}
          value={statusFilter}
          options={statusOptions}
          onChange={(value) => updateUrlParams({ status: value })}
          active={statusFilter !== "ALL"}
        />
        <FilterPillSelect
          label={t("filters.cityLabel")}
          value={cityFilter}
          options={cityOptions}
          onChange={(value) => updateUrlParams({ city: value })}
          active={cityFilter !== "ALL"}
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
            onClick={() => updateUrlParams({ search: null, status: null, city: null, attention: null, dateFrom: null, dateTo: null })}
            className="inline-flex h-10 items-center gap-1 rounded-full px-3 text-body-sm font-semibold text-neutral-600 hover:bg-neutral-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            {t("filters.clear")}
          </button>
        )}
        <button
          type="button"
          onClick={() => void reload()}
          disabled={isInitialLoading}
          aria-label={t("filters.refresh")}
          title={t("filters.refresh")}
          className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
        >
          <RefreshCw className={cn("h-4 w-4", isInitialLoading && "animate-spin")} aria-hidden="true" />
        </button>
      </div>

      {errorBannerText && <ErrorBanner className="mb-6">{errorBannerText}</ErrorBanner>}

      <div
        className={cn(
          hasSidePanel
            ? "lg:grid lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px] lg:gap-6 lg:items-start"
            : "",
        )}
      >
        <div className="min-w-0">
          {isInitialLoading ? (
            <div className="rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 text-body-sm text-neutral-500 shadow-sm sm:px-6">
              {t("loading")}
            </div>
          ) : pickups.length === 0 ? (
            <div className="flex items-start gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
              <ClipboardList className="mt-0.5 h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
              <div>
                <p className="text-body-sm font-semibold text-neutral-800">{t("empty.title")}</p>
                <p className="text-caption text-neutral-500">{t("empty.description")}</p>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile & Split-pane Compact Ledger Cards */}
              <div
                className={cn(
                  "flex flex-col divide-y divide-neutral-100 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm",
                  hasSidePanel ? "xl:hidden" : "md:hidden",
                )}
              >
                {pickups.map((pickup) => {
                  const isSelected = selectedId === pickup.id;
                  return (
                    <div
                      key={pickup.id}
                      className={cn("flex items-start justify-between gap-3 px-5 py-3.5", isSelected ? "bg-[#F4FBF7]" : "bg-white")}
                    >
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2">
                          <span className="text-body-sm font-semibold text-neutral-900">{orderNumber(pickup.id)}</span>
                          <span className={cn("inline-flex shrink-0 rounded-full px-2 py-0.5 text-caption font-semibold", toneCls(pickupStatusTone(pickup.status)))}>
                            {getStatusLabel(pickup.status)}
                          </span>
                        </p>
                        <p className="text-caption text-neutral-500">
                          {[formatAdminDate(pickup.pickupDate, locale), pickup.requester.cityCorporation].filter(Boolean).join(" · ")}
                        </p>
                        <p className="mt-1 truncate text-caption text-neutral-700">
                          <span className="text-neutral-500">{t("table.household")}:</span> {pickup.requester.fullName}
                          <span className="text-neutral-300"> · </span>
                          <span className="text-neutral-500">{t("table.collector")}:</span>{" "}
                          {pickup.assignedCollector?.fullName ?? t("table.unassigned")}
                        </p>
                        <p className="truncate text-caption text-neutral-500">
                          {formatItemsSummary(pickup.items)} ({formatWeightSummary(pickup)})
                          <span className="text-neutral-300"> · </span>
                          <span className="font-semibold text-neutral-900">
                            {pickup.payment ? formatCurrencyBdt(pickup.payment.amount, locale) : t("table.noPayment")}
                          </span>
                        </p>
                        {renderAttentionBadges(pickup)}
                      </div>
                      <button
                        type="button"
                        onClick={() => updateUrlParams({ id: isSelected ? null : pickup.id })}
                        className={cn(
                          "inline-flex min-h-[36px] shrink-0 items-center rounded-full px-4 text-body-sm font-semibold transition-colors",
                          isSelected
                            ? "bg-[#147D64] text-white"
                            : "border border-neutral-200 bg-white text-neutral-700 hover:border-[#147D64] hover:text-[#147D64]",
                        )}
                      >
                        {isSelected ? t("table.inspecting") : t("table.inspect")}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Tablet Dense Tabular Operations Ledger */}
              <div
                className={cn(
                  "overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm",
                  hasSidePanel ? "hidden xl:block" : "hidden md:block",
                )}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-100 bg-neutral-50 text-caption font-semibold text-neutral-500">
                        <th scope="col" className="px-3 py-2.5">
                          {t("table.order")}
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          {t("table.scheduled")}
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          {t("table.household")}
                        </th>
                        {!hasSidePanel && (
                          <th scope="col" className="px-3 py-2.5">
                            {t("table.collector")}
                          </th>
                        )}
                        {!hasSidePanel && (
                          <th scope="col" className="px-3 py-2.5 hidden xl:table-cell">
                            {t("table.scrap")}
                          </th>
                        )}
                        <th scope="col" className="px-3 py-2.5 text-right">
                          {t("table.payment")}
                        </th>
                        <th scope="col" className="px-3 py-2.5">
                          {t("table.status")}
                        </th>
                        <th scope="col" className="px-3 py-2.5 text-right">
                          {t("table.action")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-body-sm">
                      {pickups.map((pickup) => {
                        const isSelected = selectedId === pickup.id;
                        return (
                          <tr
                            key={pickup.id}
                            className={cn(
                              "transition-colors",
                              isSelected ? "bg-[#F4FBF7]" : "hover:bg-[#FAFCFB]",
                            )}
                          >
                            <td className="px-3 py-3 align-top">
                              <div className="font-semibold tabular-nums text-neutral-900">
                                {orderNumber(pickup.id)}
                              </div>
                              <div className="text-caption text-neutral-600">
                                {t("table.offersCount", {
                                  count: pickup.activeOfferCount,
                                })}
                              </div>
                            </td>

                            <td className="px-3 py-3 align-top whitespace-nowrap">
                              <div className="font-medium text-neutral-900">
                                {formatAdminDate(pickup.pickupDate, locale)}
                              </div>
                              {(pickup.requester.cityCorporation || pickup.serviceArea) && (
                                <div className="text-caption text-neutral-600 max-w-[160px] truncate">
                                  {pickup.requester.cityCorporation ?? pickup.serviceArea}
                                </div>
                              )}
                            </td>

                            <td className="px-3 py-3 align-top max-w-[200px]">
                              <div className="font-medium text-neutral-900 truncate">
                                {pickup.requester.fullName}
                              </div>
                              <div className="text-caption text-neutral-600 truncate">
                                {pickup.requester.phone || pickup.requester.email}
                              </div>
                              {hasSidePanel && (
                                <div className="text-caption text-neutral-600 truncate mt-1">
                                  {pickup.assignedCollector?.fullName ?? t("table.unassigned")}
                                </div>
                              )}
                            </td>

                            {!hasSidePanel && (
                              <td className="px-3 py-3 align-top max-w-[180px]">
                                {pickup.assignedCollector ? (
                                  <>
                                    <div className="font-medium text-neutral-900 truncate">
                                      {pickup.assignedCollector.fullName}
                                    </div>
                                    <div className="text-caption text-neutral-600 truncate">
                                      {pickup.assignedCollector.phone || "-"}
                                    </div>
                                  </>
                                ) : (
                                  <span className="text-caption text-neutral-500">
                                    {t("table.unassigned")}
                                  </span>
                                )}
                              </td>
                            )}

                            {!hasSidePanel && (
                              <td className="px-3 py-3 align-top hidden xl:table-cell max-w-[180px]">
                                <div className="font-medium text-neutral-900 truncate">
                                  {formatItemsSummary(pickup.items)}
                                </div>
                                <div className="text-caption tabular-nums text-neutral-500">
                                  {formatWeightSummary(pickup)}
                                </div>
                              </td>
                            )}

                            <td className="px-3 py-3 align-top text-right whitespace-nowrap">
                              {pickup.payment ? (
                                <div className="font-semibold tabular-nums text-neutral-900">
                                  {formatCurrencyBdt(pickup.payment.amount, locale)}
                                </div>
                              ) : (
                                <span className="text-caption text-neutral-500">
                                  {t("table.noPayment")}
                                </span>
                              )}
                              {pickup.complaintCount > 0 && (
                                <div className="text-caption text-error-700 font-medium">
                                  {t("table.complaintsCount", {
                                    count: pickup.complaintCount,
                                  })}
                                </div>
                              )}
                            </td>

                            <td className="px-3 py-3 align-top">
                              <span className={cn("inline-flex rounded-full px-2 py-0.5 text-caption font-semibold", toneCls(pickupStatusTone(pickup.status)))}>
                                {getStatusLabel(pickup.status)}
                              </span>
                              {renderAttentionBadges(pickup)}
                            </td>

                            <td className="px-3 py-3 align-top text-right">
                              <button
                                type="button"
                                onClick={() => updateUrlParams({ id: isSelected ? null : pickup.id })}
                                className={cn(
                                  "inline-flex min-h-[36px] items-center rounded-full px-4 text-body-sm font-semibold transition-colors",
                                  isSelected ? "bg-[#147D64] text-white" : "border border-neutral-200 bg-white text-neutral-700 hover:border-[#147D64] hover:text-[#147D64]",
                                )}
                              >
                                {isSelected ? t("table.inspecting") : t("table.inspect")}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {hasMore && (
                <div className="mt-3 flex justify-center">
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
            </>
          )}
        </div>

        {/* Desktop (lg+) sticky side panel */}
        {selectedId && isLargeScreen && (
          <aside className="sticky top-6 max-h-[calc(100vh-3rem)] overflow-hidden overflow-y-auto rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
            <PickupDetailPanel
              key={selectedId}
              pickupId={selectedId}
              showCloseButton
              onClose={() => updateUrlParams({ id: null })}
              onPickupUpdated={() => {
                void reload();
              }}
            />
          </aside>
        )}
      </div>

      {/* Mobile / Tablet (<1024px) drawer modal */}
      {selectedId && !isLargeScreen && (
        <Modal
          isOpen
          onClose={() => updateUrlParams({ id: null })}
          title={`${t("detail.title")} ${orderNumber(selectedId)}`}
          maxWidthClassName="max-w-2xl"
        >
          <PickupDetailPanel
            key={selectedId}
            pickupId={selectedId}
            showCloseButton={false}
            onClose={() => updateUrlParams({ id: null })}
            onPickupUpdated={() => {
              void reload();
            }}
          />
        </Modal>
      )}
    </>
  );
}

function AdminPickupsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const t = useTranslations("adminPickups");
  const tHandovers = useTranslations("adminHandovers");

  const view = searchParams.get("view") === "handovers" ? "handovers" : "pickups";
  const committedSearch = searchParams.get("search") ?? "";

  const rawCity = searchParams.get("city");
  const cityFilter: OverviewCity =
    rawCity === "DNCC" || rawCity === "DSCC" || rawCity === "NONE" ? rawCity : "ALL";

  const rawStatus = searchParams.get("status") ?? "";
  const handoverStatusFilter: HandoverStatusFilter = HANDOVER_STATUSES.includes(
    rawStatus as HandoverStatusFilter,
  )
    ? (rawStatus as HandoverStatusFilter)
    : "ALL";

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

  return (
    <PageContainer className="py-8 lg:py-10 max-w-7xl">
      <section className={cn(portalType.headerCard, "mb-6")}>
        <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <h1 className={portalType.pageTitle}>{view === "handovers" ? tHandovers("title") : t("title")}</h1>
          <p className={portalType.pageIntro}>{view === "handovers" ? tHandovers("subtitle") : t("subtitle")}</p>
        </div>

        <div
          role="tablist"
          aria-label={t("views.label")}
          className="inline-flex shrink-0 self-start rounded-full border border-[#DFECE5] bg-white p-1 md:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "pickups"}
            onClick={() =>
              updateUrlParams({
                view: null,
                status: null,
                attention: null,
                dateFrom: null,
                dateTo: null,
                id: null,
              })
            }
            className={cn(
              "inline-flex min-h-[36px] items-center gap-2 rounded-full px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
              view === "pickups"
                ? "bg-[#147D64] text-white"
                : "text-neutral-600 hover:bg-[#F4FBF7]",
            )}
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            <span>{t("views.pickups")}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={view === "handovers"}
            onClick={() =>
              updateUrlParams({
                view: "handovers",
                status: null,
                attention: null,
                dateFrom: null,
                dateTo: null,
                id: null,
              })
            }
            className={cn(
              "inline-flex min-h-[36px] items-center gap-2 rounded-full px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
              view === "handovers"
                ? "bg-[#147D64] text-white"
                : "text-neutral-600 hover:bg-[#F4FBF7]",
            )}
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
            <span>{t("views.handovers")}</span>
          </button>
        </div>
        </div>
      </section>

      {view === "handovers" ? (
        <AdminHandoversView
          cityFilter={cityFilter}
          statusFilter={handoverStatusFilter}
          committedSearch={committedSearch}
          onUpdateParams={updateUrlParams}
        />
      ) : (
        <AdminPickupsLedgerView
          cityFilter={cityFilter}
          committedSearch={committedSearch}
          searchParams={searchParams}
          updateUrlParams={updateUrlParams}
        />
      )}
    </PageContainer>
  );
}

export default function AdminPickupsPage() {
  const { user, isLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });
  const t = useTranslations("adminPickups");

  if (isLoading || !user || user.role !== "ADMIN") {
    return null;
  }

  return (
    <React.Suspense
      fallback={<div className="p-8 text-neutral-600">{t("loading")}</div>}
    >
      <AdminPickupsContent />
    </React.Suspense>
  );
}
