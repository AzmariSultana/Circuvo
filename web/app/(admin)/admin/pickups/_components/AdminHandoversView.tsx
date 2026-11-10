"use client";

import * as React from "react";
import Link from "next/link";
import {
  Archive,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  RefreshCw,
  Scale,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  acceptAdminHandover,
  getAdminHandovers,
  rejectAdminHandover,
  type AdminHandoverItem,
  type HandoverSummaryCounts,
  type OverviewCity,
} from "@/lib/api/admin";
import { resolveApiError } from "@/lib/apiError";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { isWasteCategory } from "@/lib/wasteCategories";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilterPillSelect } from "@/components/FilterPillSelect";
import { Input } from "@/components/Input";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { Modal } from "@/components/Modal";
import { StatusPill } from "@/components/StatusPill";
import { formatAdminDateTime, formatAdminNumber } from "../../_lib/format";

export type HandoverStatusFilter = "ALL" | "PENDING" | "ACCEPTED" | "REJECTED";

function handoverStatusTone(status: AdminHandoverItem["status"]): "warning" | "success" | "error" {
  switch (status) {
    case "ACCEPTED":
      return "success";
    case "REJECTED":
      return "error";
    case "PENDING":
    default:
      return "warning";
  }
}

function HandoverSearchForm({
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

export function AdminHandoversView({
  cityFilter,
  statusFilter,
  committedSearch,
  onUpdateParams,
}: {
  cityFilter: OverviewCity;
  statusFilter: HandoverStatusFilter;
  committedSearch: string;
  onUpdateParams: (patch: Record<string, string | null>) => void;
}) {
  const locale = useLocale();
  const t = useTranslations("adminHandovers");
  const tWaste = useTranslations("wasteCategories");
  const tVehicle = useTranslations("adminCollectors.vehicleTypes");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [summary, setSummary] = React.useState<HandoverSummaryCounts | null>(null);
  const [acceptTarget, setAcceptTarget] = React.useState<AdminHandoverItem | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<AdminHandoverItem | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState("");
  const [modalError, setModalError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(null);

  const fetchPage = React.useCallback(
    async (cursor: string | undefined) => {
      const res = await getAdminHandovers({
        cursor,
        limit: 25,
        city: cityFilter,
        status: statusFilter,
        search: committedSearch || undefined,
      });
      setSummary(res.summary);
      return { items: res.handovers, nextCursor: res.nextCursor };
    },
    [cityFilter, committedSearch, statusFilter],
  );

  const {
    items: handovers,
    isInitialLoading,
    isLoading: isLoadingMore,
    hasMore,
    loadMore,
    reload,
    error: loadError,
  } = useCursorPagination(fetchPage, { refreshOnFocus: true });

  const formatNum = (value: number, decimals = 0) => formatAdminNumber(value, locale, decimals);

  const formatMaterialName = (material: string) => {
    const upper = material.toUpperCase();
    return isWasteCategory(upper) ? tWaste(`${upper}.label`) : material;
  };

  const formatVehicleType = (vehicleType: string | null | undefined) => {
    if (!vehicleType) return null;
    if (
      vehicleType === "BICYCLE_VAN" ||
      vehicleType === "MOTORCYCLE_VAN" ||
      vehicleType === "PICKUP_TRUCK" ||
      vehicleType === "TRUCK"
    ) {
      return tVehicle(vehicleType);
    }
    return vehicleType;
  };

  const handleConfirmAccept = async () => {
    if (!acceptTarget || isSubmitting) return;
    setModalError(null);
    setIsSubmitting(true);
    try {
      await acceptAdminHandover(acceptTarget.id);
      setAcceptTarget(null);
      setFeedback({ type: "success", message: t("feedback.accepted") });
      await reload();
    } catch (err: unknown) {
      setModalError(resolveApiError(err, tErrors, tFields, t("errors.acceptFailed")));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || isSubmitting) return;
    const trimmed = rejectionReason.trim();
    if (!trimmed) {
      setModalError(t("rejectModal.reasonRequired"));
      return;
    }
    setModalError(null);
    setIsSubmitting(true);
    try {
      await rejectAdminHandover(rejectTarget.id, trimmed);
      setRejectTarget(null);
      setRejectionReason("");
      setFeedback({ type: "success", message: t("feedback.rejected") });
      await reload();
    } catch (err: unknown) {
      setModalError(resolveApiError(err, tErrors, tFields, t("errors.rejectFailed")));
    } finally {
      setIsSubmitting(false);
    }
  };

  const cityOptions = [
    { value: "ALL", label: t("filters.cityAll") },
    { value: "DNCC", label: t("filters.cityDncc") },
    { value: "DSCC", label: t("filters.cityDscc") },
  ];

  const statusOptions = [
    { value: "ALL", label: t("filters.statusAll") },
    { value: "PENDING", label: t("statuses.PENDING") },
    { value: "ACCEPTED", label: t("statuses.ACCEPTED") },
    { value: "REJECTED", label: t("statuses.REJECTED") },
  ];

  const hasActiveFilters = Boolean(committedSearch || cityFilter !== "ALL" || statusFilter !== "ALL");

  return (
    <div className="space-y-6">
      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm flex items-start justify-between gap-3">
          <div>
            <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
              {t("summary.pendingRequests")}
            </p>
            <p className="text-data-xl font-bold font-data tabular-nums text-warning-700 mt-1">
              {summary ? formatNum(summary.pendingCount) : "-"}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-50 text-warning-700">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm flex items-start justify-between gap-3">
          <div>
            <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
              {t("summary.pendingKg")}
            </p>
            <p className="text-data-xl font-bold font-data tabular-nums text-neutral-900 mt-1">
              {summary ? t("units.kg", { value: formatNum(summary.pendingKg, 1) }) : "-"}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 text-neutral-700">
            <Scale className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm flex items-start justify-between gap-3">
          <div>
            <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
              {t("summary.acceptedVolume")}
            </p>
            <p className="text-data-xl font-bold font-data tabular-nums text-success-700 mt-1">
              {summary ? t("units.kg", { value: formatNum(summary.acceptedKg, 1) }) : "-"}
            </p>
            {summary && (
              <p className="text-caption text-neutral-600 mt-1">
                {t("summary.acceptedCountSub", { count: formatNum(summary.acceptedCount) })}
              </p>
            )}
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-50 text-success-700">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm flex items-start justify-between gap-3">
          <div>
            <p className="text-caption font-semibold uppercase tracking-wider text-neutral-600">
              {t("summary.rejected")}
            </p>
            <p className="text-data-xl font-bold font-data tabular-nums text-error-700 mt-1">
              {summary ? formatNum(summary.rejectedCount) : "-"}
            </p>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-error-50 text-error-700">
            <XCircle className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 flex flex-wrap items-center gap-3 shadow-sm">
        <HandoverSearchForm
          key={committedSearch}
          initialValue={committedSearch}
          placeholder={t("filters.searchPlaceholder")}
          ariaLabel={t("filters.searchAria")}
          submitLabel={t("filters.searchSubmit")}
          onSubmitSearch={(val) => onUpdateParams({ search: val || null })}
        />

        <FilterPillSelect
          label={t("filters.cityLabel")}
          value={cityFilter}
          options={cityOptions}
          onChange={(value) => onUpdateParams({ city: value === "ALL" ? null : value })}
          active={cityFilter !== "ALL"}
        />

        <FilterPillSelect
          label={t("filters.statusLabel")}
          value={statusFilter}
          options={statusOptions}
          onChange={(value) => onUpdateParams({ status: value === "ALL" ? null : value })}
          active={statusFilter !== "ALL"}
        />

        {hasActiveFilters && (
          <Button
            variant="ghost"
            className="min-h-[48px] gap-1 text-neutral-700"
            onClick={() => onUpdateParams({ search: null, city: null, status: null })}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>{t("filters.clear")}</span>
          </Button>
        )}

        <Button
          variant="secondary"
          className="min-h-[48px] bg-white gap-2 ml-auto"
          onClick={() => void reload()}
          disabled={isInitialLoading}
        >
          <RefreshCw className={cn("h-4 w-4", isInitialLoading && "animate-spin")} aria-hidden="true" />
          <span>{t("filters.refresh")}</span>
        </Button>
      </div>

      {feedback && (
        <div
          role="status"
          className={cn(
            "flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-body-sm font-medium",
            feedback.type === "success"
              ? "border-success-500 bg-success-50 text-success-700"
              : "border-error-500 bg-error-50 text-error-700",
          )}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label={t("feedback.dismiss")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {loadError && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{t("errors.loadFailed")}</span>
            <Button variant="secondary" className="min-h-[48px] bg-white" onClick={() => void reload()}>
              {t("filters.retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isInitialLoading ? (
        <div className="space-y-3 animate-pulse" role="status" aria-busy="true">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-[112px] rounded-2xl border border-neutral-200 bg-white p-4" />
          ))}
        </div>
      ) : handovers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-white py-16 px-4 text-center">
          <Archive className="h-12 w-12 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
          <p className="text-body font-semibold text-neutral-900">{t("empty.title")}</p>
          <p className="text-body-sm text-neutral-600 mt-1 max-w-md mx-auto">{t("empty.description")}</p>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="flex flex-col gap-3 md:hidden">
            {handovers.map((item) => {
              const vehicle = formatVehicleType(item.collector.collectorProfile?.vehicleType);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/admin/people?tab=collectors&id=${encodeURIComponent(item.collectorId)}`}
                        className="inline-flex items-center gap-1 text-body font-semibold text-role-admin-700 hover:underline"
                      >
                        <span className="truncate">{item.collector.fullName || t("unknownCollector")}</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </Link>
                      <p className="text-caption text-neutral-600 truncate">
                        {item.collector.phone || item.collector.email || "-"}
                      </p>
                      <p className="text-caption text-neutral-600 mt-1">
                        {[item.collector.cityCorporation, item.collector.collectorProfile?.serviceArea]
                          .filter(Boolean)
                          .join(" / ") || "-"}
                      </p>
                      {vehicle && (
                        <p className="text-caption text-neutral-600">
                          {vehicle}
                          {item.collector.collectorProfile?.vehicleNumber
                            ? ` (${item.collector.collectorProfile.vehicleNumber})`
                            : ""}
                        </p>
                      )}
                    </div>
                    <StatusPill tone={handoverStatusTone(item.status)}>
                      {t(`statuses.${item.status}` as Parameters<typeof t>[0])}
                    </StatusPill>
                  </div>

                  <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3 space-y-1">
                    {item.materials.map((m, idx) => (
                      <div key={idx} className="flex justify-between text-caption">
                        <span className="text-neutral-700">{formatMaterialName(m.material)}</span>
                        <span className="font-data tabular-nums font-semibold text-neutral-900">
                          {t("units.kg", { value: formatNum(m.weightKg, 2) })}
                        </span>
                      </div>
                    ))}
                    <div className="border-t border-neutral-200 pt-2 mt-2 flex justify-between text-body-sm font-bold text-neutral-900">
                      <span>{t("table.totalWeight")}</span>
                      <span className="font-data tabular-nums">
                        {t("units.kg", { value: formatNum(item.totalWeightKg, 2) })}
                      </span>
                    </div>
                  </div>

                  {item.status === "REJECTED" && item.rejectionReason && (
                    <p className="rounded-xl border border-error-500 bg-error-50 px-3 py-2 text-caption text-error-700">
                      {t("table.reasonPrefix", { reason: item.rejectionReason })}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-neutral-600 border-t border-neutral-100 pt-3">
                    <span>{formatAdminDateTime(item.createdAt, locale)}</span>
                    {item.status === "PENDING" && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setModalError(null);
                            setAcceptTarget(item);
                          }}
                          className="min-h-[48px] border-success-500 text-success-700 bg-success-50 hover:bg-success-50"
                        >
                          {t("actions.accept")}
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() => {
                            setModalError(null);
                            setRejectionReason("");
                            setRejectTarget(item);
                          }}
                          className="min-h-[48px]"
                        >
                          {t("actions.reject")}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50 text-caption font-semibold uppercase text-neutral-600">
                    <th scope="col" className="px-4 py-3">{t("table.collector")}</th>
                    <th scope="col" className="px-4 py-3">{t("table.areaVehicle")}</th>
                    <th scope="col" className="px-4 py-3">{t("table.materials")}</th>
                    <th scope="col" className="px-4 py-3 text-right">{t("table.totalWeight")}</th>
                    <th scope="col" className="px-4 py-3">{t("table.submitted")}</th>
                    <th scope="col" className="px-4 py-3">{t("table.status")}</th>
                    <th scope="col" className="px-4 py-3 text-right">{t("table.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-body-sm">
                  {handovers.map((item) => {
                    const vehicle = formatVehicleType(item.collector.collectorProfile?.vehicleType);
                    return (
                      <tr key={item.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="px-4 py-3 align-top">
                          <Link
                            href={`/admin/people?tab=collectors&id=${encodeURIComponent(item.collectorId)}`}
                            className="inline-flex items-center gap-1 font-semibold text-role-admin-700 hover:underline"
                          >
                            <span>{item.collector.fullName || t("unknownCollector")}</span>
                            <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                          </Link>
                          <div className="text-caption text-neutral-600 mt-1">
                            {item.collector.phone || item.collector.email || "-"}
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top max-w-[200px]">
                          <div className="font-medium text-neutral-900">
                            {item.collector.cityCorporation || "-"}
                          </div>
                          {item.collector.collectorProfile?.serviceArea && (
                            <div className="text-caption text-neutral-600 truncate">
                              {item.collector.collectorProfile.serviceArea}
                            </div>
                          )}
                          {vehicle && (
                            <div className="text-caption text-neutral-600 mt-1">
                              {vehicle}
                              {item.collector.collectorProfile?.vehicleNumber
                                ? ` · ${item.collector.collectorProfile.vehicleNumber}`
                                : ""}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top">
                          <div className="space-y-1 text-caption tabular-nums">
                            {item.materials.map((m, idx) => (
                              <div key={idx}>
                                <span className="text-neutral-700">{formatMaterialName(m.material)}:</span>{" "}
                                <span className="font-data font-semibold text-neutral-900">
                                  {t("units.kg", { value: formatNum(m.weightKg, 2) })}
                                </span>
                              </div>
                            ))}
                          </div>
                        </td>

                        <td className="px-4 py-3 align-top text-right whitespace-nowrap font-data tabular-nums font-bold text-neutral-900">
                          {t("units.kg", { value: formatNum(item.totalWeightKg, 2) })}
                        </td>

                        <td className="px-4 py-3 align-top whitespace-nowrap text-caption text-neutral-700">
                          <div>{formatAdminDateTime(item.createdAt, locale)}</div>
                          {item.reviewedAt && (
                            <div className="text-neutral-600 mt-1">
                              {t("table.reviewedAt", { date: formatAdminDateTime(item.reviewedAt, locale) })}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top">
                          <StatusPill tone={handoverStatusTone(item.status)}>
                            {t(`statuses.${item.status}` as Parameters<typeof t>[0])}
                          </StatusPill>
                          {item.status === "REJECTED" && item.rejectionReason && (
                            <p className="text-caption text-error-700 mt-1 max-w-[200px]">
                              {t("table.reasonPrefix", { reason: item.rejectionReason })}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                          {item.status === "PENDING" ? (
                            <div className="inline-flex items-center gap-2">
                              <Button
                                variant="secondary"
                                onClick={() => {
                                  setModalError(null);
                                  setAcceptTarget(item);
                                }}
                                className="min-h-[48px] border-success-500 text-success-700 bg-success-50 hover:bg-success-50"
                              >
                                {t("actions.accept")}
                              </Button>
                              <Button
                                variant="destructive"
                                onClick={() => {
                                  setModalError(null);
                                  setRejectionReason("");
                                  setRejectTarget(item);
                                }}
                                className="min-h-[48px]"
                              >
                                {t("actions.reject")}
                              </Button>
                            </div>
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
            <div className="flex justify-center pt-2">
              <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
            </div>
          )}
        </>
      )}

      {/* Accept Confirmation Modal */}
      <Modal
        isOpen={Boolean(acceptTarget)}
        onClose={() => {
          if (!isSubmitting) setAcceptTarget(null);
        }}
        title={t("acceptModal.title")}
      >
        {acceptTarget && (
          <div className="space-y-4">
            <p className="text-body-sm text-neutral-700">
              {t("acceptModal.description", {
                name: acceptTarget.collector.fullName || t("unknownCollector"),
                kg: formatNum(acceptTarget.totalWeightKg, 2),
              })}
            </p>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-1">
              {acceptTarget.materials.map((m, idx) => (
                <div key={idx} className="flex justify-between text-caption">
                  <span className="text-neutral-700">{formatMaterialName(m.material)}</span>
                  <span className="font-data tabular-nums font-semibold text-neutral-900">
                    {t("units.kg", { value: formatNum(m.weightKg, 2) })}
                  </span>
                </div>
              ))}
            </div>

            {modalError && <ErrorBanner>{modalError}</ErrorBanner>}

            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                onClick={() => setAcceptTarget(null)}
                disabled={isSubmitting}
                className="min-h-[48px] bg-white"
              >
                {t("acceptModal.cancel")}
              </Button>
              <Button
                onClick={() => void handleConfirmAccept()}
                disabled={isSubmitting}
                className="min-h-[48px]"
              >
                {isSubmitting ? t("acceptModal.submitting") : t("acceptModal.confirm")}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Reason Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => {
          if (!isSubmitting) {
            setRejectTarget(null);
            setRejectionReason("");
          }
        }}
        title={t("rejectModal.title")}
      >
        {rejectTarget && (
          <form onSubmit={handleConfirmReject} className="space-y-4">
            <p className="text-body-sm text-neutral-700">
              {t("rejectModal.description", {
                name: rejectTarget.collector.fullName || t("unknownCollector"),
                kg: formatNum(rejectTarget.totalWeightKg, 2),
              })}
            </p>

            <div>
              <label htmlFor="admin-handover-reject-reason" className="block text-label font-medium text-neutral-800 mb-1">
                {t("rejectModal.reasonLabel")}
              </label>
              <textarea
                id="admin-handover-reject-reason"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder={t("rejectModal.placeholder")}
                rows={4}
                required
                className="w-full rounded-xl border border-neutral-300 bg-white p-3 text-body-sm text-neutral-900 focus:border-role-admin-700 focus:outline-none focus-visible:shadow-focus"
              />
            </div>

            {modalError && <ErrorBanner>{modalError}</ErrorBanner>}

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectionReason("");
                }}
                disabled={isSubmitting}
                className="min-h-[48px] bg-white"
              >
                {t("rejectModal.cancel")}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isSubmitting || !rejectionReason.trim()}
                className="min-h-[48px]"
              >
                {isSubmitting ? t("rejectModal.submitting") : t("rejectModal.confirm")}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
