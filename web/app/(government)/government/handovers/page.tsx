"use client";

import { useMaterialName } from "@/lib/materials";
import { HandoverDetailModal } from "@/components/government/HandoverDetailModal";
import { useL } from "@/lib/useL";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Archive, RefreshCw, Settings, ShieldOff, X } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { Modal } from "@/components/Modal";
import { portalType } from "@/components/portalType";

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

function GovernmentHandoversContent() {
  const L = useL();
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-US";
  const router = useRouter();
  const pathname = usePathname() ?? "/government/handovers";
  const searchParams = useSearchParams();

  const t = useTranslations("governmentHandovers");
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

  const formatMaterial = useMaterialName();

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

  const sectionCard = "rounded-3xl border border-[#DFECE5] bg-white shadow-sm";
  const statusCls = (s: GovernmentHandoverItem["status"]) => {
    const tone = statusTone(s);
    return tone === "success" ? "bg-[#EAF7F0] text-[#147D64]" : tone === "error" ? "bg-error-50 text-error-700" : "bg-warning-50 text-warning-700";
  };

  return (
    <div className="space-y-6">
      <section className={portalType.headerCard}>
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className={portalType.pageTitle}>{t("title")}</h1>
            <p className={portalType.pageIntro}>{t("subtitle")}</p>
          </div>
          {!isDisabled && (
            <button
              type="button"
              onClick={() => void loadData()}
              disabled={isLoading}
              aria-label={t("refresh")}
              title={t("refresh")}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center self-start rounded-full border border-[#DFECE5] bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60 sm:self-auto"
            >
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={cn(
            "flex items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-body-sm font-semibold",
            feedback.type === "success" ? "bg-[#EAF7F0] text-[#147D64]" : "bg-error-50 text-error-700",
          )}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label={t("dismissFeedback")} className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-black/5">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {error && (
        <ErrorBanner>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button variant="secondary" className="min-h-[40px] bg-white" onClick={() => void loadData()}>
              {tCommon("retry")}
            </Button>
          </div>
        </ErrorBanner>
      )}

      {isDisabled ? (
        <section className={cn(sectionCard, "flex flex-col gap-3 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6")}>
          <div className="flex items-start gap-3">
            <ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-neutral-400" aria-hidden="true" />
            <div>
              <h2 className={portalType.sectionTitle}>{t("disabledTitle")}</h2>
              <p className={portalType.sectionIntro}>{t("disabledDescription")}</p>
            </div>
          </div>
          <Link href="/government/settings" className="inline-flex min-h-[36px] shrink-0 items-center gap-2 self-start rounded-full border border-neutral-200 px-4 text-body-sm font-semibold text-neutral-700 hover:bg-neutral-50 sm:self-auto">
            <Settings className="h-4 w-4" aria-hidden="true" />
            {t("settingsLink")}
          </Link>
        </section>
      ) : (
        <>
          {/* One strip: what is waiting and what was decided */}
          <section aria-label={L("মূল হিসাব", "Key numbers")} className={cn(sectionCard, "grid grid-cols-2 overflow-hidden lg:grid-cols-4")}>
            {[
              { key: "pending", label: t("summary.pendingRequests"), value: summary ? nf.format(summary.pendingCount) : "–", sub: summary ? t("weightKg", { weight: nf1.format(summary.pendingKg) }) : "", warn: (summary?.pendingCount ?? 0) > 0 },
              { key: "accepted", label: t("summary.acceptedVolume"), value: summary ? t("weightKg", { weight: nf1.format(summary.acceptedKg) }) : "–", sub: summary ? t("summary.acceptedSub", { count: nf.format(summary.acceptedCount) }) : "" },
              { key: "rejected", label: t("summary.rejected"), value: summary ? nf.format(summary.rejectedCount) : "–", sub: L("কারণসহ ফেরত", "Returned with a reason") },
              { key: "total", label: L("মোট অনুরোধ", "All requests"), value: summary ? nf.format(summary.pendingCount + summary.acceptedCount + summary.rejectedCount) : "–", sub: L("এই সিটি কর্পোরেশনে", "In this city corporation") },
            ].map((k, i) => (
              <div
                key={k.key}
                className={cn("px-5 py-5 sm:px-6 border-neutral-100", i % 2 === 0 && "border-r", i < 2 && "border-b lg:border-b-0", i === 1 && "lg:border-r")}
              >
                <p className="truncate text-caption font-medium text-neutral-500">{k.label}</p>
                {isLoading && !summary ? (
                  <div className="mt-2 h-7 w-20 animate-pulse rounded bg-neutral-200" />
                ) : (
                  <p className={`${portalType.statValue} text-neutral-900`}>{k.value}</p>
                )}
                <p className={cn("mt-0.5 truncate text-caption font-semibold", k.warn ? "text-warning-700" : "text-[#147D64]")}>{k.sub}</p>
              </div>
            ))}
          </section>

          <div className="flex flex-wrap gap-2" role="group" aria-label={t("filters.label")}>
            {STATUS_FILTERS.map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateStatusFilter(st)}
                  className={cn(
                    "inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold transition-colors",
                    active ? "bg-[#147D64] text-white" : "border border-[#DFECE5] bg-white text-neutral-700 hover:bg-[#F4FBF7]",
                  )}
                >
                  {/* The server's PENDING filter returns every open stage (review, scheduled, in transit…), not only new requests. */}
                  {st === "ALL" ? t("filters.all") : st === "PENDING" ? L("চলমান", "In progress") : t(`statuses.${st}` as Parameters<typeof t>[0])}
                </button>
              );
            })}
          </div>

          <section className={cn(sectionCard, "overflow-hidden")}>
            <div className="px-5 pt-5 sm:px-6 sm:pt-6">
              <h2 className={portalType.sectionTitle}>{L("হস্তান্তরের অনুরোধ", "Handover requests")}</h2>
              <p className={portalType.sectionIntro}>{L("নতুনগুলো আগে", "Newest first")}</p>
            </div>

            {isLoading ? (
              <div className="flex flex-col gap-3 px-5 py-5 sm:px-6">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-xl bg-neutral-100" />
                ))}
              </div>
            ) : handovers.length === 0 ? (
              <div className="flex items-center gap-3 px-5 py-6 sm:px-6">
                <Archive className="h-6 w-6 shrink-0 text-neutral-300" aria-hidden="true" />
                <p className="text-body-sm text-neutral-500">{t("empty")}</p>
              </div>
            ) : (
              <>
                <ul className="mt-3 divide-y divide-neutral-100 border-t border-neutral-100">
                  {handovers.map((h) => (
                    <li key={h.id} className="flex flex-col gap-3 px-5 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-body-sm">
                          {renderCollectorName(h)}
                          <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", statusCls(h.status))}>{t(`statuses.${h.status}` as Parameters<typeof t>[0])}</span>
                        </p>
                        <p className="mt-0.5 truncate text-caption text-neutral-500">
                          {[dateFormatter.format(new Date(h.createdAt)), h.collector.collectorProfile?.serviceArea].filter(Boolean).join(" · ")}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1">
                          {h.materials.map((m, i) => (
                            <span key={i} className="inline-flex items-center gap-1 rounded-full bg-[#F4FBF7] py-0.5 pl-1.5 pr-2.5 text-caption text-neutral-600">
                              <MaterialCategorySticker category={m.material} className="h-4 w-5 shrink-0" />
                              {formatMaterial(m.material)}
                              <span className="font-semibold tabular-nums text-neutral-800">{t("weightKg", { weight: nf1.format(m.weightKg) })}</span>
                            </span>
                          ))}
                        </div>
                        {h.status === "REJECTED" && h.rejectionReason && (
                          <p className="mt-1 text-caption text-error-700">{t("reasonPrefix", { reason: h.rejectionReason })}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center justify-between gap-4 lg:justify-end">
                        <p className="text-body-sm font-bold tabular-nums text-neutral-900">{t("weightKg", { weight: nf1.format(h.totalWeightKg) })}</p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailId(h.id)}
                            className="inline-flex min-h-[36px] items-center rounded-full px-3 text-body-sm font-semibold text-neutral-600 transition-colors hover:bg-neutral-50 hover:text-neutral-900"
                          >
                            {L("বিবরণ", "Details")}
                          </button>
                          {h.status === "PENDING" && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setModalError(null);
                                  setRejectionReason("");
                                  setRejectTarget(h);
                                }}
                                className="inline-flex min-h-[36px] items-center rounded-full border border-neutral-200 bg-white px-4 text-body-sm font-semibold text-error-700 transition-colors hover:bg-error-50"
                              >
                                {t("actions.rejectLabel")}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setModalError(null);
                                  setAcceptTarget(h);
                                }}
                                className="inline-flex min-h-[36px] items-center rounded-full bg-[#147D64] px-4 text-body-sm font-semibold text-white transition-colors hover:bg-[#0F6550]"
                              >
                                {t("actions.acceptLabel")}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                {nextCursor ? (
                  <div className="flex justify-center border-t border-neutral-100 py-2">
                    <button
                      type="button"
                      disabled={isLoadingMore}
                      onClick={() => void loadData({ cursor: nextCursor, append: true })}
                      className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7] disabled:opacity-60"
                    >
                      {isLoadingMore ? tCommon("loadingMore") : L("আরও দেখান", "Show more")}
                    </button>
                  </div>
                ) : (
                  <div className="h-2" />
                )}
              </>
            )}
          </section>
        </>
      )}

      {detailId && <HandoverDetailModal id={detailId} onClose={() => setDetailId(null)} onChanged={() => void loadData()} collectorDetailsShared={collectorDetailsShared} />}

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
            <p className="text-body-sm text-neutral-700">{t("acceptModal.confirmText")}</p>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-1">
              {acceptTarget.materials.map((m, idx) => (
                <div key={idx} className="flex justify-between text-caption">
                  <span className="text-neutral-700">{formatMaterial(m.material)}</span>
                  <span className="tabular-nums font-semibold text-neutral-900">
                    {t("weightKg", { weight: nf1.format(m.weightKg) })}
                  </span>
                </div>
              ))}
              <div className="border-t border-neutral-200 pt-2 mt-2 flex justify-between text-body-sm font-bold text-neutral-900">
                <span>{t("columns.totalWeight")}</span>
                <span className="tabular-nums">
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
                maxLength={500}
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
