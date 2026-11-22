"use client";

import * as React from "react";
import { Check, Eye, EyeOff, MessageSquare, QrCode, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { listFeedback, getFeedbackStats, type FeedbackStats } from "@/lib/api/feedback";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { portalType } from "@/components/portalType";
import { ErrorBanner } from "@/components/ErrorBanner";
import { cn } from "@/lib/utils";

const FOCUS_REFRESH_THROTTLE_MS = 10_000;

export function FeedbackTab() {
  const t = useTranslations("adminFeedback");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const numberLocale = locale === "bn" ? "bn-BD" : "en-US";

  const fetchPage = React.useCallback((cursor: string | undefined) => listFeedback({ cursor }), []);
  const {
    items: feedbackList,
    isInitialLoading,
    isLoading: isLoadingMore,
    hasMore,
    loadMore,
    reload,
    error: listError,
  } = useCursorPagination(fetchPage, { refreshOnFocus: true });

  const [stats, setStats] = React.useState<FeedbackStats | null>(null);
  const [statsError, setStatsError] = React.useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  const [showQR, setShowQR] = React.useState(false);
  const [isLinkVisible, setIsLinkVisible] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const statsCounterRef = React.useRef(0);
  const lastStatsFetchRef = React.useRef(0);
  const copyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const refreshStats = React.useCallback(async () => {
    const requestId = ++statsCounterRef.current;
    try {
      const res = await getFeedbackStats();
      if (requestId !== statsCounterRef.current) return;
      setStats(res);
      setStatsError(null);
      lastStatsFetchRef.current = Date.now();
    } catch {
      if (requestId !== statsCounterRef.current) return;
      setStatsError(t("errorLoading"));
    }
  }, [t]);

  React.useEffect(() => {
    let cancelled = false;
    const requestId = ++statsCounterRef.current;

    getFeedbackStats()
      .then((res) => {
        if (cancelled || requestId !== statsCounterRef.current) return;
        setStats(res);
        setStatsError(null);
        lastStatsFetchRef.current = Date.now();
      })
      .catch(() => {
        if (cancelled || requestId !== statsCounterRef.current) return;
        setStatsError(t("errorLoading"));
      });

    return () => {
      cancelled = true;
    };
  }, [t]);

  React.useEffect(() => {
    const refreshIfStale = () => {
      if (Date.now() - lastStatsFetchRef.current < FOCUS_REFRESH_THROTTLE_MS) return;
      void refreshStats();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") refreshIfStale();
    };

    window.addEventListener("focus", refreshIfStale);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("focus", refreshIfStale);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshStats]);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([refreshStats(), reload()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const formatNum = React.useCallback(
    (value: number, decimals: number = 0) =>
      new Intl.NumberFormat(numberLocale, {
        minimumFractionDigits: decimals > 0 ? 1 : 0,
        maximumFractionDigits: decimals,
      }).format(value),
    [numberLocale],
  );

  const formatDate = React.useCallback(
    (iso: string) =>
      new Date(iso).toLocaleDateString(numberLocale, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
    [numberLocale],
  );

  const formatTime = React.useCallback(
    (iso: string) =>
      new Date(iso).toLocaleTimeString(numberLocale, {
        hour: "2-digit",
        minute: "2-digit",
      }),
    [numberLocale],
  );

  const formatDateTime = React.useCallback(
    (iso: string) =>
      new Date(iso).toLocaleString(numberLocale, {
        dateStyle: "medium",
        timeStyle: "short",
      }),
    [numberLocale],
  );

  const feedbackUrl = typeof window !== "undefined" ? `${window.location.origin}/feedback` : "";

  const handleCopy = async () => {
    if (!feedbackUrl) return;
    try {
      await navigator.clipboard.writeText(feedbackUrl);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard write unavailable in non-secure contexts
    }
  };

  const willUseCls = (willUse: "YES" | "NO" | "MAYBE") =>
    willUse === "YES" ? "bg-[#EAF7F0] text-[#147D64]" : willUse === "NO" ? "bg-error-50 text-error-700" : "bg-warning-50 text-warning-700";
  const pill = "inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-body-sm font-semibold transition-colors";
  const nothingYet = !isInitialLoading && !listError && feedbackList.length === 0 && (!stats || stats.total === 0);
  const score = (v: number) => t("scoreOutOfFive", { score: formatNum(v, 0) });

  return (
    <section className="overflow-hidden rounded-3xl border border-[#DFECE5] bg-white shadow-sm">
      <div className="flex flex-col gap-3 px-5 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:pt-6">
        <div className="min-w-0">
          <h2 className={portalType.sectionTitle}>{t("title")}</h2>
          <p className={portalType.sectionIntro}>{t("subtitle")}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={isRefreshing}
            aria-label={t("refresh")}
            title={t("refresh")}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-colors hover:text-[#147D64] disabled:opacity-60"
          >
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setShowQR((prev) => !prev)}
            className={cn(pill, showQR ? "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50" : "bg-[#147D64] text-white hover:bg-[#0F6550]")}
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            {showQR ? t("hideQR") : t("generateQR")}
          </button>
        </div>
      </div>

      {showQR && (
        <div className="mx-5 mt-4 flex flex-col items-center gap-5 rounded-2xl bg-neutral-50 p-4 sm:mx-6 md:flex-row md:items-start">
          <div className="shrink-0 rounded-2xl bg-white p-2">
            <QRCodeSVG value={feedbackUrl} size={160} level="H" includeMargin />
          </div>
          <div className="w-full min-w-0 space-y-3">
            <div>
              <h3 className="text-body-sm font-semibold text-neutral-900">{t("qrTitle")}</h3>
              <p className="text-caption text-neutral-500">{t("qrDescription")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code
                className={cn(
                  "flex h-10 min-w-[200px] flex-1 items-center truncate rounded-full border border-neutral-200 bg-white px-4 font-body text-body-sm text-neutral-800",
                  isLinkVisible ? "select-all" : "select-none blur-sm",
                )}
              >
                {feedbackUrl}
              </code>
              <button
                type="button"
                onClick={() => setIsLinkVisible((v) => !v)}
                aria-label={isLinkVisible ? t("hideLink") : t("showLink")}
                title={isLinkVisible ? t("hideLink") : t("showLink")}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 hover:text-neutral-900"
              >
                {isLinkVisible ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
              <button type="button" onClick={() => void handleCopy()} className={cn(pill, "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50")}>
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#147D64]" aria-hidden="true" />
                    {t("copied")}
                  </>
                ) : (
                  t("copy")
                )}
              </button>
            </div>
            <p className="text-caption text-neutral-500">{t("linkHiddenHint")}</p>
          </div>
        </div>
      )}

      <div className="px-5 sm:px-6">
        {statsError && <ErrorBanner className="mt-4">{statsError}</ErrorBanner>}
        {listError && <ErrorBanner className="mt-4">{t("errorLoading")}</ErrorBanner>}
      </div>

      {isInitialLoading ? (
        <p className="px-5 py-6 text-body-sm text-neutral-500 sm:px-6">{t("loading")}</p>
      ) : nothingYet ? (
        <p className="flex items-center gap-3 px-5 py-6 text-body-sm text-neutral-600 sm:px-6">
          <MessageSquare className="h-5 w-5 shrink-0 text-neutral-300" aria-hidden="true" />
          {t("noFeedback")}
        </p>
      ) : (
        <>
          {stats && stats.total > 0 && (
            <div className="mt-4 grid grid-cols-2 border-y border-neutral-100 lg:grid-cols-4">
              <div className="px-5 py-4 sm:px-6">
                <p className={portalType.statLabel}>{t("averageScores")}</p>
                <p className={cn(portalType.statValue, "text-neutral-900")}>{formatNum(stats.total)}</p>
                <p className="text-caption text-neutral-500">{t("submissions", { count: stats.total })}</p>
              </div>
              {[
                { label: t("helpfulLabel"), value: stats.averages.helpful },
                { label: t("impactLabel"), value: stats.averages.impact },
                { label: t("ratingLabel"), value: stats.averages.rating },
              ].map((row, i) => (
                <div key={row.label} className={cn("border-l border-neutral-100 px-5 py-4 sm:px-6", i === 1 && "border-l-0 border-t lg:border-l lg:border-t-0", i === 2 && "border-t lg:border-t-0")}>
                  <p className={portalType.statLabel}>{row.label}</p>
                  <p className={cn(portalType.statValue, "text-neutral-900")}>{t("scoreOutOfFive", { score: formatNum(row.value, 1) })}</p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${Math.min(100, Math.max(0, (row.value / 5) * 100))}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          <ul className="divide-y divide-neutral-100">
            {feedbackList.map((item) => (
              <li key={item.id} className="px-5 py-3.5 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="text-body-sm font-semibold text-neutral-900">{formatDateTime(item.createdAt)}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-caption font-semibold", willUseCls(item.willUse))}>
                      {t("table.willUse")}: {t(`willUseOptions.${item.willUse}` as Parameters<typeof t>[0])}
                    </span>
                  </p>
                  <p className="text-caption tabular-nums text-neutral-600">
                    {t("table.help")} <span className="font-semibold text-neutral-900">{score(item.helpInRealLife)}</span>
                    <span className="text-neutral-300"> · </span>
                    {t("table.impact")} <span className="font-semibold text-neutral-900">{score(item.positiveImpact)}</span>
                    <span className="text-neutral-300"> · </span>
                    {t("table.rating")} <span className="font-semibold text-warning-700">★ {score(item.rating)}</span>
                  </p>
                </div>
                {item.suggestions && (
                  <p className="mt-1 whitespace-pre-wrap text-caption text-neutral-700">
                    <span className="font-semibold text-[#147D64]">{t("suggestionsHeading")}: </span>
                    {item.suggestions}
                  </p>
                )}
                {item.dislikes && (
                  <p className="mt-1 whitespace-pre-wrap text-caption text-neutral-700">
                    <span className="font-semibold text-error-700">{t("dislikesHeading")}: </span>
                    {item.dislikes}
                  </p>
                )}
              </li>
            ))}
          </ul>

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
        </>
      )}
    </section>
  );
}
