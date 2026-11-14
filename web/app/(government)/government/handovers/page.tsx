"use client";

import { HandoverDetailModal } from "@/components/government/HandoverDetailModal";
import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  Clock,
  RefreshCw,
  Scale,
  Settings,
  ShieldOff,
  X,
  XCircle,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AuthApiError } from "@/lib/api/auth";
import {
  acceptGovernmentHandover,
  getGovernmentHandovers,
  rejectGovernmentHandover,
  type GovernmentHandoverItem,
  type HandoverSummaryCounts,
} from "@/lib/api/government";
import { resolveApiError } from "@/lib/apiError";
import { isWasteCategory } from "@/lib/wasteCategories";
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { Modal } from "@/components/Modal";
import { StatusPill } from "@/components/StatusPill";

type HandoverStatusFilter = "ALL" | "PENDING" | "ACCEPTED" | "REJECTED";
const STATUS_FILTERS: HandoverStatusFilter[] = ["ALL", "PENDING", "ACCEPTED", "REJECTED"];
const PAGE_LIMIT = 25;

function statusTone(status: GovernmentHandoverItem["status"]): "warning" | "success" | "error" {
  switch (status) {
    case "ACCEPTED":
    case "CLOSED":
      return "success";
    case "REJECTED":
    case "DISPUTED":
      return "error";
    case "PENDING":
    default:
      return "warning";
  }
}

function HandoversSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" role="status" aria-busy="true">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-[112px] rounded-2xl border border-neutral-200 bg-white p-4" />
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="h-[104px] rounded-2xl border border-neutral-200 bg-white p-4" />
        ))}
      </div>
    </div>
  );
}

function GovernmentHandoversContent() {
  const L = useL();
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const pathname = usePathname() ?? "/government/handovers";
  const searchParams = useSearchParams();

  const t = useTranslations("governmentHandovers");
  const tWaste = useTranslations("wasteCategories");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const rawStatus = searchParams.get("status");
  const statusFilter: HandoverStatusFilter = STATUS_FILTERS.includes(
    rawStatus as HandoverStatusFilter,
  )
    ? (rawStatus as HandoverStatusFilter)
    : "ALL";

  const [handovers, setHandovers] = React.useState<GovernmentHandoverItem[]>([]);
  const [summary, setSummary] = React.useState<HandoverSummaryCounts | null>(null);
  const [collectorDetailsShared, setCollectorDetailsShared] = React.useState(true);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [isDisabled, setIsDisabled] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [acceptTarget, setAcceptTarget] = React.useState<GovernmentHandoverItem | null>(null);
  const [detailId, setDetailId] = React.useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<GovernmentHandoverItem | null>(null);
  const [rejectionReason, setRejectionReason] = React.useState("");
  const [modalError, setModalError] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "success" | "error"; message: string } | null>(null);

  const updateStatusFilter = (nextStatus: HandoverStatusFilter) => {
    const next = new URLSearchParams(searchParams.toString());
    if (nextStatus === "ALL") {
      next.delete("status");
    } else {
      next.set("status", nextStatus);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const nf = React.useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);
  const nf1 = React.useMemo(
    () => new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    [intlLocale],
  );
  const nf2 = React.useMemo(
    () => new Intl.NumberFormat(intlLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [intlLocale],
  );
  const dateFormatter = React.useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Dhaka",
      }),
    [intlLocale],
  );

  const formatMaterial = (material: string) => {
    const upper = material.toUpperCase();
    return isWasteCategory(upper) ? tWaste(`${upper}.label`) : material;
  };

  const loadData = React.useCallback(
    async (opts?: { cursor?: string; append?: boolean }) => {
      const isMore = Boolean(opts?.append);
      if (isMore) {
        setIsLoadingMore(true);
      } else {
        setIsLoading(true);
        setError(null);
        setIsDisabled(false);
      }

      try {
        const res = await getGovernmentHandovers({
          limit: PAGE_LIMIT,
          cursor: opts?.cursor,
          status: statusFilter,
        });
        if (!res.handoversEnabled) {
          setIsDisabled(true);
          setHandovers([]);
          return;
        }
        setHandovers((prev) => (isMore ? [...prev, ...res.handovers] : res.handovers));
        setNextCursor(res.nextCursor ?? null);
        setCollectorDetailsShared(res.collectorDetailsShared);
        if (res.summary) {
          setSummary(res.summary);
        }
      } catch (err) {
        if (err instanceof AuthApiError && err.code === "HANDOVERS_DISABLED") {
          setIsDisabled(true);
          setHandovers([]);
        } else {
          const msg = resolveApiError(err, tErrors, tFields, t("loadError"));
          if (isMore) {
            setFeedback({ type: "error", message: msg });
          } else {
            setError(msg);
          }
        }
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    },
    [statusFilter, t, tErrors, tFields],
  );

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAccept = async () => {
    if (!acceptTarget || isSubmitting) return;
    setModalError(null);
    setIsSubmitting(true);
    try {
      await acceptGovernmentHandover(acceptTarget.id);
      setAcceptTarget(null);
      setFeedback({ type: "success", message: t("toasts.accepted") });
      await loadData();
    } catch (err: unknown) {
      setModalError(resolveApiError(err, tErrors, tFields, t("toasts.acceptFailed")));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || isSubmitting) return;
    const trimmed = rejectionReason.trim();
    if (!trimmed) {
      setModalError(t("toasts.reasonRequired"));
      return;
    }
    setModalError(null);
    setIsSubmitting(true);
    try {
      await rejectGovernmentHandover(rejectTarget.id, trimmed);
      setRejectTarget(null);
      setRejectionReason("");
      setFeedback({ type: "success", message: t("toasts.rejected") });
      await loadData();
    } catch (err: unknown) {
      setModalError(resolveApiError(err, tErrors, tFields, t("toasts.rejectFailed")));
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderCollectorName = (h: GovernmentHandoverItem) => {
    if (!collectorDetailsShared || !h.collector.fullName) {
      return (
        <span className="inline-flex items-center rounded-lg border border-neutral-200 bg-neutral-50 px-2 py-1 text-caption font-medium text-neutral-700">
          {t("redactedCollector")}
        </span>
      );
    }
    return <span className="font-semibold text-neutral-900">{h.collector.fullName}</span>;
  };

  return (
    <div className="space-y-6">
      {/* Header + Filter Controls */}
      <div className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-5 sm:p-6 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-700/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-800 mb-2">
            <Archive className="h-3.5 w-3.5 text-primary-700" aria-hidden="true" />
            {L("পথ খ · অনুমোদিত সংগ্রহকেন্দ্র", "Pathway B · Authorized Municipal Collection Points")}
          </span>
          <h1 className="text-h2 font-extrabold text-neutral-900">{t("title")}</h1>
          <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
        </div>

        {!isDisabled && (
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex flex-wrap rounded-xl border border-[#C5E3D4] bg-white/90 p-1"
              role="group"
              aria-label={t("filters.label")}
            >
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  aria-pressed={statusFilter === st}
                  onClick={() => updateStatusFilter(st)}
                  className={cn(
                    "min-h-[40px] rounded-lg px-3 text-caption font-semibold transition-colors",
                    statusFilter === st ? "bg-primary-700 text-white shadow-sm" : "text-neutral-700 hover:bg-neutral-50",
                  )}
                >
                  {st === "ALL" ? t("filters.all") : t(`statuses.${st}` as Parameters<typeof t>[0])}
                </button>
              ))}
            </div>

            <Button
              variant="secondary"
              onClick={() => void loadData()}
              disabled={isLoading}
              className="min-h-[44px] bg-white gap-2"
            >
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} aria-hidden="true" />
              <span>{t("refresh")}</span>
            </Button>
          </div>
        )}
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
            aria-label={t("dismissFeedback")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-black/5"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" className="min-h-[48px] bg-white" onClick={() => void loadData()}>
              {tCommon("retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isDisabled ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-10 shadow-sm flex flex-col items-center text-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
            <ShieldOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-h4 font-bold text-neutral-900">{t("disabledTitle")}</h2>
          <p className="text-body-sm text-neutral-600 max-w-md">{t("disabledDescription")}</p>
          <Link
            href="/government/settings"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-body-sm font-semibold text-neutral-900 hover:bg-neutral-50 mt-2"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
            <span>{t("settingsLink")}</span>
          </Link>
        </div>
      ) : isLoading ? (
        <HandoversSkeleton />
      ) : (
        <>
          {/* 4 Summary Cards (Horizontal Icon-Left Pastel Capsules) */}
          {summary && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-[#FCE3C0] bg-gradient-to-br from-[#FFFDF7] via-[#FFFFFF] to-[#FEF5E7] p-4 shadow-sm flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-warning-600 text-white shadow-sm">
                  <Clock className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-neutral-600">
                    {t("summary.pendingRequests")}
                  </p>
                  <p className="text-[22px] font-extrabold font-data tabular-nums text-warning-700 mt-1 leading-none">
                    {nf.format(summary.pendingCount)}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#D4E4FA] bg-gradient-to-br from-[#EDF5FF] via-[#FFFFFF] to-[#F5F9FF] p-4 shadow-sm flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#2563EB] text-white shadow-sm">
                  <Scale className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-neutral-600">
                    {t("summary.pendingKg")}
                  </p>
                  <p className="text-[22px] font-extrabold font-data tabular-nums text-neutral-900 mt-1 leading-none">
                    {t("weightKg", { weight: nf1.format(summary.pendingKg) })}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#CDEADF] bg-gradient-to-br from-[#EAF8F2] via-[#FFFFFF] to-[#F2FAF6] p-4 shadow-sm flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#147D64] text-white shadow-sm">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-neutral-600">
                    {t("summary.acceptedVolume")}
                  </p>
                  <p className="text-[22px] font-extrabold font-data tabular-nums text-success-700 mt-1 leading-none">
                    {t("weightKg", { weight: nf1.format(summary.acceptedKg) })}
                  </p>
                  <p className="text-[11px] text-neutral-500 mt-1">
                    {t("summary.acceptedSub", { count: nf.format(summary.acceptedCount) })}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#FADBD8] bg-gradient-to-br from-[#FFF5F5] via-[#FFFFFF] to-[#FEF2F2] p-4 shadow-sm flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-error-600 text-white shadow-sm">
                  <XCircle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-neutral-600">
                    {t("summary.rejected")}
                  </p>
                  <p className="text-[22px] font-extrabold font-data tabular-nums text-error-700 mt-1 leading-none">
                    {nf.format(summary.rejectedCount)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {handovers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-white py-16 px-4 text-center">
              <Archive className="h-12 w-12 text-neutral-400 mx-auto mb-3" aria-hidden="true" />
              <p className="text-body font-semibold text-neutral-900">{t("empty")}</p>
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="flex flex-col gap-3 md:hidden">
                {handovers.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div>{renderCollectorName(h)}</div>
                        <p className="text-caption text-neutral-600 mt-1">
                          {dateFormatter.format(new Date(h.createdAt))}
                        </p>
                        {h.collector.collectorProfile?.serviceArea && (
                          <p className="text-caption text-primary-700 font-medium mt-1">
                            {h.collector.collectorProfile.serviceArea}
                          </p>
                        )}
                      </div>
                      <StatusPill tone={statusTone(h.status)}>
                        {t(`statuses.${h.status}` as Parameters<typeof t>[0])}
                      </StatusPill>
                    </div>

                    <div className="rounded-xl border border-neutral-100 bg-neutral-50 p-3 space-y-1">
                      {h.materials.map((m, i) => (
                        <div key={i} className="flex justify-between text-caption">
                          <span className="text-neutral-700">{formatMaterial(m.material)}</span>
                          <span className="font-data tabular-nums font-semibold text-neutral-900">
                            {t("weightKg", { weight: nf1.format(m.weightKg) })}
                          </span>
                        </div>
                      ))}
                      <div className="border-t border-neutral-200 pt-2 mt-2 flex justify-between text-body-sm font-bold text-neutral-900">
                        <span>{t("columns.totalWeight")}</span>
                        <span className="font-data tabular-nums">
                          {t("weightKg", { weight: nf2.format(h.totalWeightKg) })}
                        </span>
                      </div>
                    </div>

                    {h.status === "REJECTED" && h.rejectionReason && (
                      <p className="rounded-xl border border-error-500 bg-error-50 px-3 py-2 text-caption text-error-700">
                        {t("reasonPrefix", { reason: h.rejectionReason })}
                      </p>
                    )}

                    <div className="flex justify-end border-t border-neutral-100 pt-3">
                      <Button variant="secondary" className="min-h-[48px]" onClick={() => setDetailId(h.id)}>
                        {L("বিবরণ ও পরের ধাপ", "Details & next step")}
                      </Button>
                    </div>
                    {h.status === "PENDING" && (
                      <div className="flex justify-end gap-2 border-t border-neutral-100 pt-3">
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setModalError(null);
                            setAcceptTarget(h);
                          }}
                          className="min-h-[48px] border-success-500 text-success-700 bg-success-50 hover:bg-success-50"
                        >
                          {t("actions.acceptLabel")}
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() => {
                            setModalError(null);
                            setRejectionReason("");
                            setRejectTarget(h);
                          }}
                          className="min-h-[48px]"
                        >
                          {t("actions.rejectLabel")}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-neutral-50 border-b border-neutral-200 text-caption font-semibold uppercase text-neutral-600">
                        <th scope="col" className="px-4 py-3">{t("columns.collector")}</th>
                        <th scope="col" className="px-4 py-3">{t("columns.dateArea")}</th>
                        <th scope="col" className="px-4 py-3">{t("columns.materials")}</th>
                        <th scope="col" className="px-4 py-3 text-right">{t("columns.totalWeight")}</th>
                        <th scope="col" className="px-4 py-3">{t("columns.status")}</th>
                        <th scope="col" className="px-4 py-3 text-right">{t("columns.actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 text-body-sm">
                      {handovers.map((h) => (
                        <tr key={h.id} className="hover:bg-neutral-50 transition-colors">
                          <td className="px-4 py-3 align-top">{renderCollectorName(h)}</td>

                          <td className="px-4 py-3 align-top">
                            <div className="font-medium text-neutral-900">
                              {dateFormatter.format(new Date(h.createdAt))}
                            </div>
                            {h.collector.collectorProfile?.serviceArea && (
                              <div className="text-caption text-primary-700 mt-1 truncate max-w-[180px]">
                                {h.collector.collectorProfile.serviceArea}
                              </div>
                            )}
                          </td>

                          <td className="px-4 py-3 align-top">
                            <div className="flex flex-wrap gap-1.5 text-caption tabular-nums">
                              {h.materials.map((m, i) => (
                                <span
                                  key={i}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFECE5] bg-[#F7FCF9] px-2.5 py-1"
                                >
                                  <MaterialCategorySticker category={m.material} className="h-5 w-6" />
                                  <span className="font-semibold text-neutral-800">{formatMaterial(m.material)}:</span>
                                  <span className="font-data font-bold text-[#147D64]">
                                    {t("weightKg", { weight: nf1.format(m.weightKg) })}
                                  </span>
                                </span>
                              ))}
                            </div>
                          </td>

                          <td className="px-4 py-3 align-top text-right font-data tabular-nums font-bold text-neutral-900 whitespace-nowrap">
                            {t("weightKg", { weight: nf2.format(h.totalWeightKg) })}
                          </td>

                          <td className="px-4 py-3 align-top">
                            <StatusPill tone={statusTone(h.status)}>
                              {t(`statuses.${h.status}` as Parameters<typeof t>[0])}
                            </StatusPill>
                            {h.status === "REJECTED" && h.rejectionReason && (
                              <p className="text-caption text-error-700 mt-1 max-w-[200px]">
                                {t("reasonPrefix", { reason: h.rejectionReason })}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3 align-top text-right whitespace-nowrap">
                            {h.status === "PENDING" ? (
                              <div className="inline-flex items-center gap-2">
                                <Button
                                  variant="secondary"
                                  onClick={() => {
                                    setModalError(null);
                                    setAcceptTarget(h);
                                  }}
                                  className="min-h-[48px] border-success-500 text-success-700 bg-success-50 hover:bg-success-50"
                                >
                                  {t("actions.acceptLabel")}
                                </Button>
                                <Button
                                  variant="destructive"
                                  onClick={() => {
                                    setModalError(null);
                                    setRejectionReason("");
                                    setRejectTarget(h);
                                  }}
                                  className="min-h-[48px]"
                                >
                                  {t("actions.rejectLabel")}
                                </Button>
                              </div>
                            ) : null}
                            <Button variant="ghost" className="ml-2 min-h-[48px]" onClick={() => setDetailId(h.id)}>
                              {L("বিবরণ", "Details")}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {nextCursor && (
                  <div className="flex justify-center border-t border-neutral-200 p-4 bg-neutral-50">
                    <LoadMoreButton
                      hasMore={Boolean(nextCursor)}
                      isLoading={isLoadingMore}
                      onClick={() => void loadData({ cursor: nextCursor, append: true })}
                    />
                  </div>
                )}
              </div>

              {nextCursor && (
                <div className="flex justify-center md:hidden pt-2">
                  <LoadMoreButton
                    hasMore={Boolean(nextCursor)}
                    isLoading={isLoadingMore}
                    onClick={() => void loadData({ cursor: nextCursor, append: true })}
                  />
                </div>
              )}
            </>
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
        {detailId && <HandoverDetailModal id={detailId} onClose={() => setDetailId(null)} onChanged={() => void loadData()} />}

      {acceptTarget && (
          <div className="space-y-4">
            <p className="text-body-sm text-neutral-700">{t("acceptModal.confirmText")}</p>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-1">
              {acceptTarget.materials.map((m, idx) => (
                <div key={idx} className="flex justify-between text-caption">
                  <span className="text-neutral-700">{formatMaterial(m.material)}</span>
                  <span className="font-data tabular-nums font-semibold text-neutral-900">
                    {t("weightKg", { weight: nf1.format(m.weightKg) })}
                  </span>
                </div>
              ))}
              <div className="border-t border-neutral-200 pt-2 mt-2 flex justify-between text-body-sm font-bold text-neutral-900">
                <span>{t("columns.totalWeight")}</span>
                <span className="font-data tabular-nums">
                  {t("weightKg", { weight: nf2.format(acceptTarget.totalWeightKg) })}
                </span>
              </div>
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
                onClick={() => void handleAccept()}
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
          <form onSubmit={handleReject} className="space-y-4">
            <p className="text-body-sm text-neutral-700">{t("rejectModal.prompt")}</p>

            <div>
              <label htmlFor="gov-handover-reject-reason" className="block text-label font-medium text-neutral-800 mb-1">
                {t("rejectModal.reasonLabel")}
              </label>
              <textarea
                id="gov-handover-reject-reason"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder={t("rejectModal.placeholder")}
                rows={4}
                required
                className="w-full rounded-xl border border-neutral-300 bg-white p-3 text-body-sm text-neutral-900 focus:border-primary-700 focus:outline-none focus-visible:shadow-focus"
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

export default function GovernmentHandoversPage() {
  const t = useTranslations("governmentHandovers");
  return (
    <React.Suspense
      fallback={
        <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-body-sm text-neutral-600">
          {t("loading")}
        </div>
      }
    >
      <GovernmentHandoversContent />
    </React.Suspense>
  );
}
