"use client";

import { useMaterialName } from "@/lib/materials";
import * as React from "react";
import { CheckCircle2, History, X } from "lucide-react";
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
import { useL } from "@/lib/useL";
import { cn } from "@/lib/utils";
import { isWasteCategory } from "@/lib/wasteCategories";
import { portalType } from "@/components/portalType";

interface StockItem {
  id: string;
  material: string;
  weightKg: number;
  /** Part of weightKg not already held for an open handover or a pending dealer sale. */
  availableKg?: number;
}

interface StockSummary {
  totalCurrentStock: number;
  availableStock?: number;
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
  const tCommon = useTranslations("common");
  const tWaste = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const numberLocale = locale === "bn" ? "bn-BD" : "en-US";

  const nf = React.useMemo(
    () =>
      new Intl.NumberFormat(numberLocale, {
        minimumFractionDigits: 0,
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

  const formatMaterial = useMaterialName();
  const L = useL();

  const [stock, setStock] = React.useState<StockItem[]>([]);
  const [summary, setSummary] = React.useState<StockSummary | null>(null);
  const [hasPending, setHasPending] = React.useState(false);
  const [handovers, setHandovers] = React.useState<HandoverRequest[]>([]);
  // The latest handovers first; the rest when asked for.
  const [showAllHandovers, setShowAllHandovers] = React.useState(false);
  const [nextCursor, setNextCursor] = React.useState<string | null>(null);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [handoversEnabled, setHandoversEnabled] = React.useState(true);

  const [isLoading, setIsLoading] = React.useState(true);
  const [isRequesting, setIsRequesting] = React.useState(false);
  const [isModalOpen, setIsModalOpen] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ message: string; type: "success" | "error" } | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [isRetrying, setIsRetrying] = React.useState(false);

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
      setLoadError(null);
    } catch (error) {
      // Kept on screen (not a 5-second toast) so empty numbers are never mistaken for an empty stock.
      setLoadError(resolveApiError(error, tErrors, tFields, t("loadFailed")));
    } finally {
      setIsLoading(false);
      setIsRetrying(false);
    }
  }, [t, tErrors, tFields]);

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

  // The server hands over only stock not already held for an open handover or pending dealer sale.
  const handoverItems = stock
    .map((item) => ({ ...item, handoverKg: item.availableKg ?? item.weightKg }))
    .filter((item) => item.handoverKg > 0.001);
  const handoverTotalKg =
    summary?.availableStock ?? handoverItems.reduce((sum, item) => sum + item.handoverKg, 0);
  const hasCommittedStock = stock.length > 0 && handoverItems.length === 0;

  const handleRequestHandover = async () => {
    if (isRequesting) return;
    if (!handoversEnabled) {
      showFeedback(t("requestDisabledToast"), "error");
      return;
    }
    if (handoverItems.length === 0) {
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
      <section className={`${portalType.headerCard} flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="max-w-xl">
          <h1 className={portalType.pageTitle}>
            {t("title")}
          </h1>
          <p className={portalType.pageIntro}>{t("subtitle")}</p>
        </div>
        <div className="hidden md:block w-[220px] shrink-0 -my-3 pointer-events-none select-none">
          <CollectorLogisticsArtwork className="w-full h-[124px]" />
        </div>
      </section>

      {loadError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-error-50 p-4 text-error-700 shadow-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-body-sm font-semibold">{loadError}</p>
          <button
            type="button"
            disabled={isRetrying}
            onClick={() => {
              setIsRetrying(true);
              void loadData();
            }}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center self-start rounded-full border border-error-500/40 bg-white px-5 text-body-sm font-semibold text-error-700 transition-colors hover:bg-error-50 disabled:opacity-60 sm:self-auto"
          >
            {tCommon("retry")}
          </button>
        </div>
      )}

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

      {/* Three numbers in one plain strip */}
      <section
        aria-label={t("stats.sectionLabel")}
        className="grid grid-cols-1 divide-y divide-neutral-100 rounded-3xl border border-[#DFECE5] bg-white shadow-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="px-5 py-5 sm:px-6">
          <p className={portalType.statLabel}>{t("stats.totalCurrentStock")}</p>
          <p className={`${portalType.statValue} text-neutral-900`}>
            {nf.format(totalCurrentKg)} <span className="font-body text-body font-semibold text-neutral-500">{t("stats.unitKg")}</span>
          </p>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <p className={portalType.statLabel}>{t("stats.todayCollection")}</p>
          <p className={`${portalType.statValue} text-neutral-900`}>
            {nf.format(todayKg)} <span className="font-body text-body font-semibold text-neutral-500">{t("stats.unitKg")}</span>
          </p>
          <p className="mt-0.5 text-caption font-semibold text-[#147D64]">{t("stats.thisWeekSub", { kg: nf.format(thisWeekKg) })}</p>
        </div>
        <div className="px-5 py-5 sm:px-6">
          <p className={portalType.statLabel}>{t("stats.pendingHandover")}</p>
          <p className={`${portalType.statValue} ${pendingKg > 0 ? "text-warning-700" : "text-neutral-900"}`}>
            {nf.format(pendingKg)} <span className="font-body text-body font-semibold text-neutral-500">{t("stats.unitKg")}</span>
          </p>
        </div>
      </section>

      {/* Current stock, with the handover action beside its heading */}
      <section aria-labelledby="stock-materials-heading" className="rounded-3xl border border-[#DFECE5] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 id="stock-materials-heading" className={portalType.sectionTitle}>
              {t("currentStockTitle")}
            </h2>
            <p className={portalType.sectionIntro}>{t("actionsPrompt")}</p>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            disabled={isRequesting || handoverItems.length === 0 || hasPending || !handoversEnabled}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-full bg-[#147D64] px-5 text-body-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#0F6550] disabled:cursor-not-allowed disabled:bg-neutral-100 disabled:text-neutral-500 disabled:shadow-none"
          >
            {isRequesting
              ? t("submitting")
              : hasPending
                ? t("handoverPending")
                : !handoversEnabled
                  ? t("handoverDisabled")
                  : t("requestHandover")}
          </button>
        </div>

        {!handoversEnabled ? (
          <p className="mt-3 rounded-xl bg-error-50 px-4 py-2.5 text-body-sm font-medium text-error-700">{t("handoversDisabledNote")}</p>
        ) : hasPending ? (
          <p className="mt-3 rounded-xl bg-warning-50 px-4 py-2.5 text-body-sm font-medium text-warning-700">{t("alreadyPendingNote")}</p>
        ) : hasCommittedStock ? (
          <p className="mt-3 rounded-xl bg-warning-50 px-4 py-2.5 text-body-sm font-medium text-warning-700">
            {L(
              "আপনার সব স্টক একটি অপেক্ষমাণ ক্রেতা বিক্রির জন্য রাখা আছে। সেটি শেষ হলে সেন্টারে হস্তান্তর করতে পারবেন।",
              "All your stock is held for a pending buyer sale. You can hand over to the center once that is settled.",
            )}
          </p>
        ) : null}

        {stock.length > 0 ? (
          <ul className="mt-2 divide-y divide-neutral-100">
            {stock.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-4 py-3">
                <span className="flex min-w-0 items-center gap-3">
                  <MaterialCategorySticker category={item.material} className="h-8 w-9 shrink-0" />
                  <span className="truncate text-body-sm font-semibold text-neutral-900">{formatMaterial(item.material)}</span>
                </span>
                <span className="shrink-0 text-body-sm font-semibold tabular-nums text-neutral-900">
                  {nf.format(item.weightKg)} {t("stats.unitKg")}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-neutral-300 px-4 py-8 text-center text-body-sm text-neutral-600">
            {t("emptyStock")}
          </p>
        )}
      </section>

      {/* Mobile-First Handover History List */}
      <section aria-labelledby="stock-history-heading" className="flex flex-col gap-4">
        <div className="rounded-3xl border border-[#DFECE5] bg-white px-5 pt-5 shadow-sm sm:px-6 sm:pt-6">
            <h2 id="stock-history-heading" className={portalType.sectionTitle}>
              {t("historyTitle")}
            </h2>

          {handovers.length > 0 ? (
            <div className="mt-2 divide-y divide-neutral-100">
              {(showAllHandovers ? handovers : handovers.slice(0, 5)).map((h) => (
                <div
                  key={h.id}
                  className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-body-sm font-semibold tabular-nums text-neutral-900">
                        {nf.format(h.totalWeightKg)} {t("stats.unitKg")}
                      </span>
                      <span className="text-body-sm text-neutral-500" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-body-sm text-neutral-500">
                        {formatHandoverDate(h.createdAt)} · {formatHandoverTime(h.createdAt)}
                      </span>
                    </div>

                    <p className="mt-0.5 text-caption leading-relaxed text-neutral-500">
                      {h.materials.map((m) => `${formatMaterial(m.material)} ${nf.format(m.weightKg)} ${t("stats.unitKg")}`).join(" · ")}
                    </p>

                    {h.status === "REJECTED" && h.rejectionReason && (
                      <p className="mt-2 rounded-xl bg-error-50 px-3 py-2 text-body-sm font-medium text-error-700">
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
            <p className="py-8 text-center text-body-sm text-neutral-600">{t("noHandovers")}</p>
          )}
        </div>

        {(handovers.length > 5 || Boolean(nextCursor)) && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setShowAllHandovers((v) => !v)}
              className="inline-flex min-h-[40px] items-center rounded-full px-4 text-body-sm font-semibold text-[#147D64] transition-colors hover:bg-[#F4FBF7]"
            >
              {showAllHandovers ? tCommon("showLess") : tCommon("showMore")}
            </button>
          </div>
        )}
        {showAllHandovers && nextCursor && (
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
              {handoverItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-4 px-4 py-3 text-body-sm">
                  <span className="min-w-0 break-words font-semibold text-neutral-700">{formatMaterial(item.material)}</span>
                  <span className="font-data font-bold text-neutral-900 tabular-nums shrink-0">
                    {nf.format(item.handoverKg)} {t("stats.unitKg")}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between gap-4 border-t border-neutral-200 bg-white px-4 py-3 text-body font-bold text-neutral-900">
              <span>{t("modal.totalWeight")}</span>
              <span className="font-data text-role-collector-700 tabular-nums shrink-0">
                {nf.format(handoverTotalKg)} {t("stats.unitKg")}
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
