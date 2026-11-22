"use client";

import { useMaterialName } from "@/lib/materials";
import * as React from "react";
import Link from "next/link";
import {
  Archive,
  RefreshCw,
  Search,
  X,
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
import { Modal } from "@/components/Modal";
import { portalType } from "@/components/portalType";
import { formatAdminDateTime, formatAdminNumber } from "../../_lib/format";

export type HandoverStatusFilter = "ALL" | "PENDING" | "ACCEPTED" | "REJECTED";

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
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [summary, setSummary] = React.useState<HandoverSummaryCounts | null>(null);
  const [acceptTarget, setAcceptTarget] = React.useState<AdminHandoverItem | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<AdminHandoverItem | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState("");
  const [modalError, setModalError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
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

  const formatMaterialName = useMaterialName();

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
    { value: "NONE", label: t("filters.cityNone") },
  ];

  const statusOptions = [
    { value: "ALL", label: t("filters.statusAll") },
    { value: "PENDING", label: t("statuses.PENDING") },
    { value: "ACCEPTED", label: t("statuses.ACCEPTED") },
    { value: "REJECTED", label: t("statuses.REJECTED") },
  ];

  const hasActiveFilters = Boolean(committedSearch || cityFilter !== "ALL" || statusFilter !== "ALL");

  const kg = (v: number) => t("units.kg", { value: formatNum(v, 1) });
  const shortArea = (a: string | null | undefined) => (a ?? "").replace(/,\s*(Bangladesh|বাংলাদেশ)\s*$/i, "");
  const statusCls = (st: AdminHandoverItem["status"]) =>
    st === "ACCEPTED" ? "bg-[#EAF7F0] text-[#147D64]" : st === "REJECTED" ? "bg-error-50 text-error-700" : "bg-warning-50 text-warning-700";
  const hasPending = handovers.some((h) => h.status === "PENDING");
  const pill = "inline-flex min-h-[36px] items-center rounded-full px-4 text-body-sm font-semibold transition-colors";
  const MATERIAL_PREVIEW = 3;

  const metaLine = (item: AdminHandoverItem) => {
    const vehicle = formatVehicleType(item.collector.collectorProfile?.vehicleType);
    const plate = item.collector.collectorProfile?.vehicleNumber?.trim();
    return [
      item.collector.cityCorporation,
      shortArea(item.collector.collectorProfile?.serviceArea),
      vehicle ? (plate ? `${vehicle} · ${plate}` : vehicle) : null,
    ]
      .filter(Boolean)
      .join(" · ");
  };

  const materialsLine = (item: AdminHandoverItem) => {
    const sorted = [...item.materials].sort((x, y) => y.weightKg - x.weightKg);
    const open = expanded.has(item.id);
    const shown = open ? sorted : sorted.slice(0, MATERIAL_PREVIEW);
    const rest = sorted.length - MATERIAL_PREVIEW;
    return (
      <div className="space-y-0.5 text-caption text-neutral-600">
        {shown.map((m, idx) => (
          <p key={idx} className="flex justify-between gap-3">
            <span>{formatMaterialName(m.material)}</span>
            <span className="whitespace-nowrap tabular-nums font-semibold text-neutral-900">{kg(m.weightKg)}</span>
          </p>
        ))}
        {rest > 0 && (
          <button
            type="button"
            onClick={() =>
              setExpanded((prev) => {
                const next = new Set(prev);
                if (next.has(item.id)) next.delete(item.id);
                else next.add(item.id);
                return next;
              })
            }
            className="font-semibold text-[#147D64] hover:underline"
          >
            {open ? t("table.showLess") : t("table.moreCount", { count: rest })}
          </button>
        )}
      </div>
    );
  };

  const actionButtons = (item: AdminHandoverItem) => (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          setModalError(null);
          setRejectionReason("");
          setRejectTarget(item);
        }}
        className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}
      >
        {t("actions.reject")}
      </button>
      <button
        type="button"
        onClick={() => {
          setModalError(null);
          setAcceptTarget(item);
        }}
        className={cn(pill, "bg-[#147D64] text-white hover:bg-[#0F6550]")}
      >
        {t("actions.accept")}
      </button>
    </div>
  );

  const collectorLink = (item: AdminHandoverItem) => (
    <Link
      href={`/admin/people?tab=collectors&id=${encodeURIComponent(item.collectorId)}`}
      className="text-body-sm font-semibold text-neutral-900 hover:text-[#147D64] hover:underline"
    >
      {item.collector.fullName || t("unknownCollector")}
    </Link>
  );

  const stats = [
    { label: t("summary.pendingRequests"), value: summary ? formatNum(summary.pendingCount) : "-", cls: summary && summary.pendingCount > 0 ? "text-warning-700" : "text-neutral-900" },
    { label: t("summary.pendingKg"), value: summary ? kg(summary.pendingKg) : "-", cls: "text-neutral-900" },
    {
      label: t("summary.acceptedVolume"),
      value: summary ? kg(summary.acceptedKg) : "-",
      cls: "text-[#147D64]",
      sub: summary ? t("summary.acceptedCountSub", { count: summary.acceptedCount }) : undefined,
    },
    { label: t("summary.rejected"), value: summary ? formatNum(summary.rejectedCount) : "-", cls: summary && summary.rejectedCount > 0 ? "text-error-700" : "text-neutral-900" },
  ];

  return (
    <div>
      {/* Numbers */}
      <section className="mb-6 grid grid-cols-2 overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm lg:grid-cols-4">
        {stats.map((st, idx) => (
          <div
            key={st.label}
            className={cn(
              "px-5 py-4 sm:px-6",
              idx % 2 === 1 && "border-l border-neutral-100",
              idx >= 2 && "border-t border-neutral-100 lg:border-t-0",
              idx === 2 && "lg:border-l",
            )}
          >
            <p className={portalType.statLabel}>{st.label}</p>
            <p className={cn(portalType.statValue, st.cls)}>{st.value}</p>
            {st.sub && <p className="text-caption text-neutral-500">{st.sub}</p>}
          </div>
        ))}
      </section>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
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
          <button
            type="button"
            onClick={() => onUpdateParams({ search: null, city: null, status: null })}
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

      {feedback && (
        <div
          role="status"
          className={cn(
            "mb-4 flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-body-sm font-semibold",
            feedback.type === "success" ? "bg-[#EAF7F0] text-[#147D64]" : "bg-error-50 text-error-700",
          )}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label={t("feedback.dismiss")}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {loadError && (
        <ErrorBanner className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{t("errors.loadFailed")}</span>
            <button type="button" onClick={() => void reload()} className="font-semibold underline">
              {t("filters.retry")}
            </button>
          </div>
        </ErrorBanner>
      )}

      {isInitialLoading ? (
        <div className="rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 text-body-sm text-neutral-500 shadow-sm sm:px-6">
          {t("loading")}
        </div>
      ) : handovers.length === 0 ? (
        <div className="flex items-start gap-3 rounded-3xl border border-[#DFECE5] bg-white px-5 py-6 shadow-sm sm:px-6">
          <Archive className="mt-0.5 h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
          <div>
            <p className="text-body-sm font-semibold text-neutral-800">{t("empty.title")}</p>
            <p className="text-caption text-neutral-500">{t("empty.description")}</p>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
          {/* Phone: rows */}
          <ul className="divide-y divide-neutral-100 md:hidden">
            {handovers.map((item) => (
              <li key={item.id} className="px-5 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {collectorLink(item)}
                    <p className="truncate text-caption text-neutral-500">{item.collector.phone || item.collector.email || "-"}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tabular-nums text-body-sm font-bold text-neutral-900">{kg(item.totalWeightKg)}</p>
                    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-caption font-semibold", statusCls(item.status))}>
                      {t(`statuses.${item.status}` as Parameters<typeof t>[0])}
                    </span>
                  </div>
                </div>
                <p className="mt-1 text-caption text-neutral-500">{metaLine(item)}</p>
                <div className="mt-1">{materialsLine(item)}</div>
                {item.status === "REJECTED" && item.rejectionReason && (
                  <p className="mt-1 text-caption text-error-700">{t("table.reasonPrefix", { reason: item.rejectionReason })}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-caption text-neutral-500">{formatAdminDateTime(item.createdAt, locale)}</span>
                  {item.status === "PENDING" && actionButtons(item)}
                </div>
              </li>
            ))}
          </ul>

          {/* Tablet and up: table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-neutral-100 bg-neutral-50 text-caption font-semibold text-neutral-500">
                  <th scope="col" className="px-4 py-2.5">{t("table.collector")}</th>
                  <th scope="col" className="px-4 py-2.5">{t("table.materials")}</th>
                  <th scope="col" className="px-4 py-2.5 text-right">{t("table.totalWeight")}</th>
                  <th scope="col" className="px-4 py-2.5">{t("table.submitted")}</th>
                  <th scope="col" className="px-4 py-2.5">{t("table.status")}</th>
                  {hasPending && <th scope="col" className="px-4 py-2.5 text-right">{t("table.actions")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 text-body-sm">
                {handovers.map((item) => (
                  <tr key={item.id} className="transition-colors hover:bg-[#FAFCFB]">
                    <td className="max-w-[260px] px-4 py-3 align-top">
                      {collectorLink(item)}
                      <p className="truncate text-caption text-neutral-500">{item.collector.phone || item.collector.email || "-"}</p>
                      <p className="text-caption text-neutral-500">{metaLine(item)}</p>
                    </td>
                    <td className="w-[240px] min-w-[200px] px-4 py-3 align-top">{materialsLine(item)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right align-top tabular-nums font-bold text-neutral-900">{kg(item.totalWeightKg)}</td>
                    <td className="whitespace-nowrap px-4 py-3 align-top text-caption text-neutral-700">
                      <p>{formatAdminDateTime(item.createdAt, locale)}</p>
                      {item.reviewedAt && (
                        <p className="text-neutral-500">{t("table.reviewedAt", { date: formatAdminDateTime(item.reviewedAt, locale) })}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className={cn("inline-flex rounded-full px-2 py-0.5 text-caption font-semibold", statusCls(item.status))}>
                        {t(`statuses.${item.status}` as Parameters<typeof t>[0])}
                      </span>
                      {item.status === "REJECTED" && item.rejectionReason && (
                        <p className="mt-1 max-w-[200px] text-caption text-error-700">{t("table.reasonPrefix", { reason: item.rejectionReason })}</p>
                      )}
                    </td>
                    {hasPending && (
                      <td className="whitespace-nowrap px-4 py-3 text-right align-top">
                        {item.status === "PENDING" ? <div className="inline-flex">{actionButtons(item)}</div> : null}
                      </td>
                    )}
                  </tr>
                ))}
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
                kg: formatNum(acceptTarget.totalWeightKg, 1),
              })}
            </p>

            <div className="space-y-1 rounded-2xl bg-neutral-50 px-4 py-3">
              {acceptTarget.materials.map((m, idx) => (
                <div key={idx} className="flex justify-between text-caption">
                  <span className="text-neutral-700">{formatMaterialName(m.material)}</span>
                  <span className="tabular-nums font-semibold text-neutral-900">
                    {t("units.kg", { value: formatNum(m.weightKg, 1) })}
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
                className="min-h-[40px] rounded-full bg-white"
              >
                {t("acceptModal.cancel")}
              </Button>
              <Button
                onClick={() => void handleConfirmAccept()}
                disabled={isSubmitting}
                className="min-h-[40px] rounded-full bg-[#147D64] hover:bg-[#0F6550]"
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
                kg: formatNum(rejectTarget.totalWeightKg, 1),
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
                className="w-full rounded-xl border border-neutral-300 bg-white p-3 text-body-sm text-neutral-900 focus:border-[#147D64] focus:outline-none focus-visible:shadow-focus"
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
                className="min-h-[40px] rounded-full bg-white"
              >
                {t("rejectModal.cancel")}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={isSubmitting || !rejectionReason.trim()}
                className="min-h-[40px] rounded-full"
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
