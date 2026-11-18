"use client";

import { itemKey, useMaterialName } from "@/lib/materials";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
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
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { Input } from "@/components/Input";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { Modal } from "@/components/Modal";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { StatusPill } from "@/components/StatusPill";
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
  const tWaste = useTranslations("wasteCategories");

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
              "inline-flex items-center gap-1 rounded-md border px-2 py-0 text-caption font-medium",
              b.tone === "error"
                ? "border-error-500 bg-error-50 text-error-700"
                : b.tone === "info"
                  ? "border-info-500 bg-info-50 text-info-700"
                  : "border-warning-500 bg-warning-50 text-warning-700",
            )}
          >
            {b.tone !== "info" && <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />}
            <span>{b.label}</span>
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
      {/* Filters Toolbar */}
      <div className="rounded-xl border border-neutral-200 bg-white p-4 mb-6 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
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

          <Button
            variant="secondary"
            className="min-h-[48px] bg-white gap-2 ml-auto"
            onClick={() => void reload()}
            disabled={isInitialLoading}
          >
            <RefreshCw
              className={cn("h-4 w-4", isInitialLoading && "animate-spin")}
              aria-hidden="true"
            />
            <span>{t("filters.refresh")}</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-body-sm text-neutral-700">
            <span className="text-caption font-semibold text-neutral-600">
              {t("filters.dateFrom")}
            </span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => updateUrlParams({ dateFrom: e.target.value || null })}
              className="min-h-[48px] rounded-lg border border-neutral-300 bg-white px-3 text-body-sm text-neutral-900 focus:border-primary-500 focus:outline-none focus-visible:shadow-focus"
            />
          </label>

          <label className="flex items-center gap-2 text-body-sm text-neutral-700">
            <span className="text-caption font-semibold text-neutral-600">
              {t("filters.dateTo")}
            </span>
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
                  city: null,
                  attention: null,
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
            <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-neutral-600">
              {t("loading")}
            </div>
          ) : pickups.length === 0 ? (
            <Card className="py-16 text-center flex flex-col items-center justify-center bg-white border border-dashed border-neutral-300 shadow-none rounded-xl">
              <ClipboardList className="w-12 h-12 text-neutral-400 mb-4" aria-hidden="true" />
              <p className="text-body font-medium text-neutral-900">{t("empty.title")}</p>
              <p className="text-body-sm text-neutral-600 mt-1 max-w-md">
                {t("empty.description")}
              </p>
            </Card>
          ) : (
            <>
              {/* Mobile & Split-pane Compact Ledger Cards */}
              <div
                className={cn(
                  "flex flex-col gap-3",
                  hasSidePanel ? "xl:hidden" : "md:hidden",
                )}
              >
                {pickups.map((pickup) => {
                  const isSelected = selectedId === pickup.id;
                  return (
                    <div
                      key={pickup.id}
                      className={cn(
                        "rounded-xl border bg-white p-4 flex flex-col gap-3",
                        isSelected
                          ? "border-role-admin-700 bg-role-admin-50"
                          : "border-neutral-200",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-data text-body font-bold text-neutral-900">
                            {orderNumber(pickup.id)}
                          </div>
                          <div className="text-caption text-neutral-600">
                            {formatAdminDate(pickup.pickupDate, locale)}
                            {pickup.requester.cityCorporation
                              ? ` / ${pickup.requester.cityCorporation}`
                              : ""}
                          </div>
                        </div>
                        <StatusPill tone={pickupStatusTone(pickup.status)}>
                          {getStatusLabel(pickup.status)}
                        </StatusPill>
                      </div>

                      {renderAttentionBadges(pickup)}

                      <dl className="grid grid-cols-2 gap-2 text-body-sm">
                        <div className="min-w-0">
                          <dt className="text-caption text-neutral-600">
                            {t("table.household")}
                          </dt>
                          <dd className="font-medium text-neutral-900 truncate">
                            {pickup.requester.fullName}
                          </dd>
                          <dd className="text-caption text-neutral-600 truncate">
                            {pickup.requester.phone || pickup.requester.email}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-caption text-neutral-600">
                            {t("table.collector")}
                          </dt>
                          <dd className="font-medium text-neutral-900 truncate">
                            {pickup.assignedCollector?.fullName ?? t("table.unassigned")}
                          </dd>
                          {pickup.assignedCollector?.phone && (
                            <dd className="text-caption text-neutral-600 truncate">
                              {pickup.assignedCollector.phone}
                            </dd>
                          )}
                        </div>
                      </dl>

                      <div className="flex items-center justify-between gap-2 border-t border-neutral-200 pt-3">
                        <div className="min-w-0">
                          <div className="text-caption text-neutral-700 truncate">
                            {formatItemsSummary(pickup.items)} ({formatWeightSummary(pickup)})
                          </div>
                          <div className="font-data tabular-nums text-body-sm font-semibold text-neutral-900">
                            {pickup.payment
                              ? formatCurrencyBdt(pickup.payment.amount, locale)
                              : t("table.noPayment")}
                          </div>
                        </div>
                        <Button
                          variant={isSelected ? "primary" : "secondary"}
                          onClick={() =>
                            updateUrlParams({ id: isSelected ? null : pickup.id })
                          }
                          className={cn(
                            "min-h-[48px] shrink-0",
                            isSelected
                              ? "bg-role-admin-700 hover:bg-role-admin-900"
                              : "bg-white",
                          )}
                        >
                          {isSelected ? t("table.inspecting") : t("table.inspect")}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Tablet Dense Tabular Operations Ledger */}
              <div
                className={cn(
                  "rounded-xl border border-neutral-200 bg-white overflow-hidden",
                  hasSidePanel ? "hidden xl:block" : "hidden md:block",
                )}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-200 bg-neutral-50 text-caption font-semibold uppercase text-neutral-600">
                        <th scope="col" className="px-4 py-3">
                          {t("table.order")}
                        </th>
                        <th scope="col" className="px-4 py-3">
                          {t("table.scheduled")}
                        </th>
                        <th scope="col" className="px-4 py-3">
                          {t("table.household")}
                        </th>
                        {!hasSidePanel && (
                          <th scope="col" className="px-4 py-3">
                            {t("table.collector")}
                          </th>
                        )}
                        {!hasSidePanel && (
                          <th scope="col" className="px-4 py-3 hidden xl:table-cell">
                            {t("table.scrap")}
                          </th>
                        )}
                        <th scope="col" className="px-4 py-3 text-right">
                          {t("table.payment")}
                        </th>
                        <th scope="col" className="px-4 py-3">
                          {t("table.status")}
                        </th>
                        <th scope="col" className="px-4 py-3 text-right">
                          {t("table.action")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 text-body-sm">
                      {pickups.map((pickup) => {
                        const isSelected = selectedId === pickup.id;
                        return (
                          <tr
                            key={pickup.id}
                            className={cn(
                              "transition-colors",
                              isSelected ? "bg-role-admin-50" : "hover:bg-neutral-50",
                            )}
                          >
                            <td className="px-4 py-3 align-top">
                              <div className="font-data tabular-nums font-bold text-neutral-900">
                                {orderNumber(pickup.id)}
                              </div>
                              <div className="text-caption text-neutral-600">
                                {t("table.offersCount", {
                                  count: pickup.activeOfferCount,
                                })}
                              </div>
                            </td>

                            <td className="px-4 py-3 align-top whitespace-nowrap">
                              <div className="font-medium text-neutral-900">
                                {formatAdminDate(pickup.pickupDate, locale)}
                              </div>
                              {(pickup.requester.cityCorporation || pickup.serviceArea) && (
                                <div className="text-caption text-neutral-600 max-w-[160px] truncate">
                                  {pickup.requester.cityCorporation ?? pickup.serviceArea}
                                </div>
                              )}
                            </td>

                            <td className="px-4 py-3 align-top max-w-[200px]">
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
                              <td className="px-4 py-3 align-top max-w-[180px]">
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
                              <td className="px-4 py-3 align-top hidden xl:table-cell max-w-[180px]">
                                <div className="font-medium text-neutral-900 truncate">
                                  {formatItemsSummary(pickup.items)}
                                </div>
                                <div className="text-caption font-data tabular-nums text-neutral-600">
                                  {formatWeightSummary(pickup)}
                                </div>
                              </td>
                            )}

                            <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                              {pickup.payment ? (
                                <div className="font-data tabular-nums font-semibold text-neutral-900">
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

                            <td className="px-4 py-3 align-top">
                              <StatusPill tone={pickupStatusTone(pickup.status)}>
                                {getStatusLabel(pickup.status)}
                              </StatusPill>
                              {renderAttentionBadges(pickup)}
                            </td>

                            <td className="px-4 py-3 align-top text-right">
                              <Button
                                variant={isSelected ? "primary" : "secondary"}
                                onClick={() =>
                                  updateUrlParams({ id: isSelected ? null : pickup.id })
                                }
                                className={cn(
                                  "min-h-[48px]",
                                  isSelected
                                    ? "bg-role-admin-700 hover:bg-role-admin-900"
                                    : "bg-white",
                                )}
                              >
                                {isSelected ? t("table.inspecting") : t("table.inspect")}
                              </Button>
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
                  <LoadMoreButton
                    hasMore={hasMore}
                    isLoading={isLoadingMore}
                    onClick={loadMore}
                  />
                </div>
              )}
            </>
          )}
        </div>

        {/* Desktop (lg+) sticky side panel */}
        {selectedId && isLargeScreen && (
          <aside className="sticky top-6 rounded-xl border border-neutral-200 bg-white overflow-hidden max-h-[calc(100vh-3rem)] overflow-y-auto">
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
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)] flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="max-w-2xl">
          <PageHeader
            title={view === "handovers" ? tHandovers("title") : t("title")}
            subtitle={view === "handovers" ? tHandovers("subtitle") : t("subtitle")}
            className="mb-0"
          />
        </div>

        <div
          role="tablist"
          aria-label={t("views.label")}
          className="inline-flex rounded-xl border border-[#D4ECE0] bg-white p-1 shadow-sm"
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
              "inline-flex min-h-[48px] items-center gap-2 rounded-lg px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
              view === "pickups"
                ? "bg-role-admin-700 text-white"
                : "text-neutral-700 hover:bg-neutral-50",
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
              "inline-flex min-h-[48px] items-center gap-2 rounded-lg px-4 text-body-sm font-semibold transition-colors focus:outline-none focus-visible:shadow-focus",
              view === "handovers"
                ? "bg-role-admin-700 text-white"
                : "text-neutral-700 hover:bg-neutral-50",
            )}
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
            <span>{t("views.handovers")}</span>
          </button>
        </div>
      </div>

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
