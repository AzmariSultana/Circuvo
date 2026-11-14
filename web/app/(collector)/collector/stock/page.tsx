"use client";

import * as React from "react";
import { Archive, CalendarDays, CheckCircle2, History, Package, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CollectorMain } from "@/components/collector/CollectorMain";
import {
  CollectorLogisticsArtwork,
  MaterialCategorySticker,
} from "@/components/illustrations/EcoIllustrations";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { Modal } from "@/components/Modal";
import { authFetch, readCsrfToken } from "@/lib/api/auth";
import { resolveApiError } from "@/lib/apiError";
import { NOTIFICATION_RECEIVED_EVENT, PICKUP_STATUS_EVENT, getTrackingSocket } from "@/lib/socket";
import { cn } from "@/lib/utils";
import { isWasteCategory } from "@/lib/wasteCategories";

interface StockItem {
  id: string;
  material: string;
  weightKg: number;
}

interface StockSummary {
  totalCurrentStock: number;
  todayCollection: number;
  thisWeekCollection: number;
  pendingHandoverWeight: number;
}

interface HandoverRequest {
  id: string;
  status: import("@/lib/api/launch").HandoverStatus;
  totalWeightKg: number;
  materials: StockItem[];
  rejectionReason?: string;
  createdAt: string;
  reviewedAt?: string;
}

interface StockResponse {
  stock: StockItem[];
  summary: StockSummary;
  hasPendingHandover: boolean;
}

interface HandoversResponse {
  handovers: HandoverRequest[];
  nextCursor?: string | null;
  handoversEnabled?: boolean;
}

function StatusBadge({ status, label }: { status: HandoverRequest["status"]; label: string }) {
  const tone =
    status === "ACCEPTED"
      ? "border-success-500/30 bg-success-50 text-success-700"
      : status === "REJECTED"
        ? "border-error-500/30 bg-error-50 text-error-700"
        : "border-warning-500/30 bg-warning-50 text-warning-700";

  return (
    <span className={cn("inline-flex items-center rounded-full border px-3 py-1 text-caption font-semibold", tone)}>
      {label}
    </span>
  );
}

function StockPageSkeleton({ label }: { label: string }) {
  return (
    <CollectorMain>
      <div role="status" aria-label={label} className="flex flex-col gap-6 animate-pulse">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm">
          <div className="h-8 w-[200px] rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-[280px] max-w-full rounded bg-neutral-100" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-28 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-56 rounded-2xl border border-neutral-200 bg-white lg:col-span-7 shadow-sm" />
          <div className="h-56 rounded-2xl border border-neutral-200 bg-white lg:col-span-5 shadow-sm" />
        </div>
        <div className="h-64 rounded-2xl border border-neutral-200 bg-white shadow-sm" />
      </div>
    </CollectorMain>
  );
}

export default function CollectorStockPage() {
  const t = useTranslations("collectorStock");
  const tWaste = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const numberLocale = locale === "bn" ? "bn-BD" : "en-US";

  const nf = React.useMemo(
    () =>
      new Intl.NumberFormat(numberLocale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [numberLocale],
  );

  const formatHandoverDate = React.useCallback(
    (iso: string) =>
      new Intl.DateTimeFormat(numberLocale, {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "Asia/Dhaka",
      }).format(new Date(iso)),
    [numberLocale],
  );

  const formatHandoverTime = React.useCallback(
    (iso: string) =>
      new Intl.DateTimeFormat(numberLocale, {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Dhaka",
      }).format(new Date(iso)),
    [numberLocale],
  );

  const formatMaterial = React.useCallback(
    (material: string) =>
      isWasteCategory(material) ? tWaste(`${material}.label`) : material.toLowerCase(),
    [tWaste],
  );

  const [stock, setStock] = React.useState<StockItem[]>([]);
  const [summary, setSummary] = React.useState<StockSummary | null>(null);
  const [hasPending, setHasPending] = React.useState(false);
  const [handovers, setHandovers] = React.useState<HandoverRequest[]>([]);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [handoversEnabled, setHandoversEnabled] = React.useState(true);

  const [isLoading, setIsLoading] = React.useState(true);
  const [isRequesting, setIsRequesting] = React.useState(false);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ message: string; type: "success" | "error" } | null>(null);

  const feedbackTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFeedback = React.useCallback((message: string, type: "success" | "error") => {
    setFeedback({ message, type });
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => setFeedback(null), 5000);
  }, []);

  React.useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const loadData = React.useCallback(async () => {
    try {
      const [stockRes, handoversRes] = await Promise.all([
        authFetch<StockResponse>("/handovers/stock"),
        authFetch<HandoversResponse>("/handovers"),
      ]);

      if (stockRes) {
        setStock(stockRes.stock);
        setSummary(stockRes.summary);
        setHasPending(stockRes.hasPendingHandover);
      }
      if (handoversRes) {
        setHandovers(handoversRes.handovers);
        setNextCursor(handoversRes.nextCursor ?? null);
        setHandoversEnabled(handoversRes.handoversEnabled ?? true);
      }
    } catch (error) {
      showFeedback(resolveApiError(error, tErrors, tFields, t("loadFailed")), "error");
    } finally {
      setIsLoading(false);
    }
  }, [showFeedback, t, tErrors, tFields]);

  const loadMoreHandovers = React.useCallback(async () => {
    if (!nextCursor || isLoadingMore) return;
    try {
      setIsLoadingMore(true);
      const res = await authFetch<HandoversResponse>(
        `/handovers?cursor=${encodeURIComponent(nextCursor)}`,
      );
      if (res) {
        setHandovers((prev) => {
          const seen = new Set(prev.map((h) => h.id));
          const merged = [...prev];
          for (const h of res.handovers) {
            if (!seen.has(h.id)) merged.push(h);
          }
          return merged;
        });
        setNextCursor(res.nextCursor ?? null);
      }
    } catch (error) {
      showFeedback(resolveApiError(error, tErrors, tFields, t("loadFailed")), "error");
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, nextCursor, showFeedback, t, tErrors, tFields]);

  React.useEffect(() => {
    void loadData();

    const socket = getTrackingSocket();
    const handleUpdate = () => {
      void loadData();
    };

    socket.on(PICKUP_STATUS_EVENT, handleUpdate);
    socket.on(NOTIFICATION_RECEIVED_EVENT, handleUpdate);

    return () => {
      socket.off(PICKUP_STATUS_EVENT, handleUpdate);
      socket.off(NOTIFICATION_RECEIVED_EVENT, handleUpdate);
    };
  }, [loadData]);

  const handleRequestHandover = async () => {
    if (!handoversEnabled) {
      showFeedback(t("requestDisabledToast"), "error");
      return;
    }
    if (stock.length === 0) {
      showFeedback(t("noStockToast"), "error");
      return;
    }

    try {
      setIsRequesting(true);
      await authFetch<{ handover: HandoverRequest }>("/handovers", {
        method: "POST",
        headers: { "x-csrf-token": readCsrfToken() },
      });

      showFeedback(t("submitSuccess"), "success");
      setIsModalOpen(false);
      await loadData();
    } catch (error: unknown) {
      showFeedback(resolveApiError(error, tErrors, tFields, t("submitFailed")), "error");
    } finally {
      setIsRequesting(false);
    }
  };

  if (isLoading && !summary) {
    return <StockPageSkeleton label={t("loading")} />;
  }

  const totalCurrentKg = summary?.totalCurrentStock ?? 0;
  const todayKg = summary?.todayCollection ?? 0;
  const thisWeekKg = summary?.thisWeekCollection ?? 0;
  const pendingKg = summary?.pendingHandoverWeight ?? 0;

  return (
    <CollectorMain>
      {/* Header Card */}
      <section className="relative overflow-hidden rounded-3xl border border-[#D4ECE0] bg-gradient-to-br from-[#FFFFFF] via-[#F2FAF6] to-[#E2F4EB] p-6 lg:p-7 shadow-[0_8px_28px_rgba(11,36,24,0.06)] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <h1 className="font-heading text-h2 sm:text-h1 font-bold text-neutral-900 tracking-tight">
            {t("title")}
          </h1>
          <p className="mt-1 text-body-sm sm:text-body text-neutral-600">{t("subtitle")}</p>
        </div>
        <div className="hidden md:block w-[220px] shrink-0 -my-3 pointer-events-none select-none">
          <CollectorLogisticsArtwork className="w-full h-auto" />
        </div>
      </section>

      {/* Inline Status / Error Feedback */}
      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={cn(
            "flex items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm",
            feedback.type === "error"
              ? "border-error-500/30 bg-error-50 text-error-700"
              : "border-success-500/30 bg-success-50 text-success-700",
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            {feedback.type === "success" && <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />}
            <p className="text-body-sm font-semibold">{feedback.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label={t("dismissFeedback")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl hover:bg-black/5 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 3 Focused KPI Cards */}
      <section aria-label={t("stats.sectionLabel")} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-body-sm font-medium text-neutral-600">{t("stats.totalCurrentStock")}</p>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
              <Archive className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-data text-h2 font-bold text-neutral-900 tabular-nums">
            {nf.format(totalCurrentKg)}{" "}
            <span className="text-body font-semibold text-neutral-600">{t("stats.unitKg")}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <p className="text-body-sm font-medium text-neutral-600">{t("stats.todayCollection")}</p>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-info-500/20 bg-info-50 text-info-700">
              <CalendarDays className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-data text-h2 font-bold text-neutral-900 tabular-nums">
            {nf.format(todayKg)}{" "}
            <span className="text-body font-semibold text-neutral-600">{t("stats.unitKg")}</span>
          </p>
          <p className="mt-1 text-caption font-medium text-neutral-600">
            {t("stats.thisWeekSub", { kg: nf.format(thisWeekKg) })}
          </p>
        </div>

        <div
          className={cn(
            "rounded-2xl border p-5 shadow-sm",
            pendingKg > 0 ? "border-warning-500/40 bg-warning-50/40" : "border-neutral-200 bg-white",
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-body-sm font-medium text-neutral-600">{t("stats.pendingHandover")}</p>
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
                pendingKg > 0
                  ? "border-warning-500/30 bg-warning-50 text-warning-700"
                  : "border-neutral-200 bg-neutral-50 text-neutral-600",
              )}
            >
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 font-data text-h2 font-bold text-neutral-900 tabular-nums">
            {nf.format(pendingKg)}{" "}
            <span className="text-body font-semibold text-neutral-600">{t("stats.unitKg")}</span>
          </p>
        </div>
      </section>

      {/* Current Stock Breakdown + Handover Action Card */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <section
          aria-labelledby="stock-materials-heading"
          className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm lg:col-span-7"
        >
          <div className="border-b border-neutral-200 px-5 py-4 sm:px-6">
            <h2 id="stock-materials-heading" className="font-heading text-h4 font-bold text-neutral-900">
              {t("currentStockTitle")}
            </h2>
          </div>

          {stock.length > 0 ? (
            <div className="divide-y divide-neutral-200">
              {stock.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F2FAF6] border border-[#D4ECE0] p-1.5">
                      <MaterialCategorySticker category={item.material} className="h-7 w-7" />
                    </div>
                    <span className="text-body-sm sm:text-body font-semibold text-neutral-800">
                      {formatMaterial(item.material)}
                    </span>
                  </div>
                  <span className="font-data text-body font-bold text-neutral-900 tabular-nums shrink-0">
                    {nf.format(item.weightKg)} {t("stats.unitKg")}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-4 bg-neutral-50 px-5 py-4 sm:px-6">
                <span className="text-body font-bold text-neutral-900">{t("total")}</span>
                <span className="font-data text-body font-bold text-role-collector-700 tabular-nums shrink-0">
                  {nf.format(totalCurrentKg)} {t("stats.unitKg")}
                </span>
              </div>
            </div>
          ) : (
            <div className="px-5 py-10 text-center sm:px-6">
              <p className="text-body-sm font-medium text-neutral-600">{t("emptyStock")}</p>
            </div>
          )}
        </section>

        <section
          aria-labelledby="stock-action-heading"
          className="flex flex-col gap-4 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5"
        >
          <div>
            <h2 id="stock-action-heading" className="font-heading text-h4 font-bold text-neutral-900">
              {t("actionsTitle")}
            </h2>
            <p className="mt-2 text-body-sm leading-relaxed text-neutral-600">{t("actionsPrompt")}</p>
          </div>

          {!handoversEnabled ? (
            <div className="rounded-xl border border-error-500/30 bg-error-50 p-4 text-body-sm font-semibold text-error-700">
              {t("handoversDisabledNote")}
            </div>
          ) : hasPending ? (
            <div className="rounded-xl border border-warning-500/30 bg-warning-50 p-4 text-body-sm font-semibold text-warning-700">
              {t("alreadyPendingNote")}
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            disabled={isRequesting || stock.length === 0 || hasPending || !handoversEnabled}
            className="flex min-h-[56px] w-full items-center justify-center rounded-xl bg-role-collector-700 px-5 text-body font-semibold text-white shadow-sm hover:bg-role-collector-900 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
          >
            {isRequesting
              ? t("submitting")
              : hasPending
                ? t("handoverPending")
                : !handoversEnabled
                  ? t("handoverDisabled")
                  : t("requestHandover")}
          </button>
        </section>
      </div>

      {/* Mobile-First Handover History List */}
      <section aria-labelledby="stock-history-heading" className="flex flex-col gap-4">
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-neutral-200 px-5 py-4 sm:px-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
              <History className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id="stock-history-heading" className="font-heading text-h4 font-bold text-neutral-900">
              {t("historyTitle")}
            </h2>
          </div>

          {handovers.length > 0 ? (
            <div className="divide-y divide-neutral-200">
              {handovers.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-data text-body font-bold text-neutral-900 tabular-nums">
                        {nf.format(h.totalWeightKg)} {t("stats.unitKg")}
                      </span>
                      <span className="text-body-sm text-neutral-500" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-body-sm font-medium text-neutral-600">
                        {formatHandoverDate(h.createdAt)} · {formatHandoverTime(h.createdAt)}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {h.materials.map((m) => (
                        <span
                          key={m.material}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCEFE4] bg-[#F4FBF7] px-2.5 py-1 text-caption font-semibold text-neutral-800"
                        >
                          <MaterialCategorySticker category={m.material} className="h-4 w-4 shrink-0" />
                          <span>
                            {formatMaterial(m.material)} ({nf.format(m.weightKg)} {t("stats.unitKg")})
                          </span>
                        </span>
                      ))}
                    </div>

                    {h.status === "REJECTED" && h.rejectionReason && (
                      <p className="mt-2 rounded-xl border border-error-500/30 bg-error-50 px-3 py-2 text-body-sm font-semibold text-error-700">
                        {t("reasonLabel", { reason: h.rejectionReason })}
                      </p>
                    )}
                  </div>

                  <div className="shrink-0">
                    <StatusBadge status={h.status} label={t(`status.${h.status}`)} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-10 text-center sm:px-6">
              <p className="text-body-sm font-medium text-neutral-600">{t("noHandovers")}</p>
            </div>
          )}
        </div>

        {nextCursor && (
          <div className="flex justify-center">
            <LoadMoreButton hasMore={Boolean(nextCursor)} isLoading={isLoadingMore} onClick={loadMoreHandovers} />
          </div>
        )}
      </section>

      {/* Handover Confirmation Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => !isRequesting && setIsModalOpen(false)}
        title={t("modal.title")}
      >
        <div className="flex flex-col gap-4">
          <p className="text-body-sm font-medium text-neutral-600">{t("modal.intro")}</p>

          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50">
            <div className="divide-y divide-neutral-200">
              {stock.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 px-4 py-3 text-body-sm">
                  <span className="font-semibold text-neutral-700">{formatMaterial(item.material)}</span>
                  <span className="font-data font-bold text-neutral-900 tabular-nums shrink-0">
                    {nf.format(item.weightKg)} {t("stats.unitKg")}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-neutral-200 bg-white px-4 py-3 text-body font-bold text-neutral-900">
              <span>{t("modal.totalWeight")}</span>
              <span className="font-data text-role-collector-700 tabular-nums shrink-0">
                {nf.format(totalCurrentKg)} {t("stats.unitKg")}
              </span>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              disabled={isRequesting}
              className="flex min-h-[48px] items-center justify-center rounded-xl border border-neutral-300 bg-white px-5 text-body-sm font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-50 transition-colors"
            >
              {t("modal.cancel")}
            </button>
            <button
              type="button"
              onClick={handleRequestHandover}
              disabled={isRequesting}
              className="flex min-h-[48px] items-center justify-center rounded-xl bg-role-collector-700 px-6 text-body-sm font-semibold text-white hover:bg-role-collector-900 disabled:bg-neutral-200 disabled:text-neutral-600 transition-colors"
            >
              {isRequesting ? t("submitting") : t("modal.submitRequest")}
            </button>
          </div>
        </div>
      </Modal>
    </CollectorMain>
  );
}
