"use client";

import * as React from "react";
import { Check, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { listFeedback, getFeedbackStats, type FeedbackStats } from "@/lib/api/feedback";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { Button } from "@/components/Button";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { cn } from "@/lib/utils";

const FOCUS_REFRESH_THROTTLE_MS = 10_000;

export function FeedbackTab() {
  const t = useTranslations("adminFeedback");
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

  const willUseBadgeClass = (willUse: "YES" | "NO" | "MAYBE") => {
    if (willUse === "YES") return "border-success-500 bg-success-50 text-success-700";
    if (willUse === "NO") return "border-error-500 bg-error-50 text-error-700";
    return "border-warning-500 bg-warning-50 text-warning-700";
  };

  const averageScoreRows = stats
    ? [
        { label: t("helpfulLabel"), value: stats.averages.helpful, color: "bg-info-500" },
        { label: t("impactLabel"), value: stats.averages.impact, color: "bg-success-500" },
        { label: t("ratingLabel"), value: stats.averages.rating, color: "bg-warning-500" },
      ]
    : [];

  const writtenItems = feedbackList.filter((item) => item.suggestions || item.dislikes);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-h4 font-semibold text-neutral-900">{t("title")}</h2>
          <p className="text-body-sm text-neutral-600 mt-1">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => void handleManualRefresh()}
            disabled={isRefreshing}
            className="min-h-[48px]"
          >
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} aria-hidden="true" />
            <span>{isRefreshing ? t("refreshing") : t("refresh")}</span>
          </Button>
          <Button
            onClick={() => setShowQR((prev) => !prev)}
            variant={showQR ? "secondary" : "primary"}
            className="min-h-[48px]"
          >
            {showQR ? t("hideQR") : t("generateQR")}
          </Button>
        </div>
      </div>

      {showQR && (
        <div className="rounded-xl border border-neutral-200 bg-white p-6 flex flex-col md:flex-row items-center gap-6">
          <div className="rounded-xl border border-neutral-200 bg-white p-3 shrink-0">
            <QRCodeSVG value={feedbackUrl} size={192} level="H" includeMargin />
          </div>
          <div className="flex-1 min-w-0 space-y-4 w-full">
            <div>
              <h3 className="text-body font-semibold text-neutral-900">{t("qrTitle")}</h3>
              <p className="text-body-sm text-neutral-600 mt-1">{t("qrDescription")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <code
                className={cn(
                  "flex-1 min-w-[200px] min-h-[48px] flex items-center rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-body-sm text-neutral-800 truncate",
                  isLinkVisible ? "select-all" : "blur-sm select-none",
                )}
              >
                {feedbackUrl}
              </code>
              <button
                type="button"
                onClick={() => setIsLinkVisible((v) => !v)}
                aria-label={isLinkVisible ? t("hideLink") : t("showLink")}
                className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-600 hover:text-neutral-900 hover:bg-neutral-50 focus:outline-none focus-visible:shadow-focus"
              >
                {isLinkVisible ? (
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Eye className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
              <Button variant="secondary" onClick={() => void handleCopy()} className="min-h-[48px]">
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-success-700" aria-hidden="true" />
                    <span>{t("copied")}</span>
                  </>
                ) : (
                  <span>{t("copy")}</span>
                )}
              </Button>
            </div>
            <p className="text-caption text-neutral-600">{t("linkHiddenHint")}</p>
          </div>
        </div>
      )}

      {statsError ? (
        <ErrorBanner>{statsError}</ErrorBanner>
      ) : stats && stats.total > 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <div className="flex justify-between items-baseline mb-5 gap-4">
            <h3 className="text-body font-semibold text-neutral-900">{t("averageScores")}</h3>
            <p className="font-data tabular-nums text-body-sm text-neutral-600">
              {t("submissions", { count: stats.total })}
            </p>
          </div>
          <div className="flex flex-col gap-4">
            {averageScoreRows.map((row) => (
              <div key={row.label}>
                <div className="flex justify-between items-baseline mb-2">
                  <span className="text-body-sm font-medium text-neutral-800">{row.label}</span>
                  <span className="font-data tabular-nums text-body-sm font-semibold text-neutral-900">
                    {t("scoreOutOfFive", { score: formatNum(row.value, 1) })}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-neutral-100 overflow-hidden">
                  <div
                    className={cn("h-full rounded-full", row.color)}
                    style={{ width: `${Math.min(100, Math.max(0, (row.value / 5) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : stats ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-10 text-center text-body-sm text-neutral-600">
          {t("noFeedback")}
        </div>
      ) : null}

      {isInitialLoading ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-body-sm text-neutral-600">
          {t("loading")}
        </div>
      ) : listError ? (
        <ErrorBanner>{t("errorLoading")}</ErrorBanner>
      ) : (
        <>
          <div className="md:hidden rounded-xl border border-neutral-200 bg-white divide-y divide-neutral-200">
            {feedbackList.length === 0 ? (
              <div className="p-8 text-center text-body-sm text-neutral-600">{t("noFeedback")}</div>
            ) : (
              feedbackList.map((item) => (
                <div key={item.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-body-sm font-semibold text-neutral-900">{formatDate(item.createdAt)}</p>
                      <p className="text-caption text-neutral-600">{formatTime(item.createdAt)}</p>
                    </div>
                    <span
                      className={cn(
                        "rounded-full border px-3 py-1 text-caption font-semibold",
                        willUseBadgeClass(item.willUse),
                      )}
                    >
                      {t(`willUseOptions.${item.willUse}` as Parameters<typeof t>[0])}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-200 text-center">
                    <div>
                      <p className="text-caption text-neutral-600">{t("table.help")}</p>
                      <p className="font-data tabular-nums text-body-sm font-semibold text-neutral-900">
                        {t("scoreOutOfFive", { score: formatNum(item.helpInRealLife, 0) })}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-neutral-600">{t("table.impact")}</p>
                      <p className="font-data tabular-nums text-body-sm font-semibold text-neutral-900">
                        {t("scoreOutOfFive", { score: formatNum(item.positiveImpact, 0) })}
                      </p>
                    </div>
                    <div>
                      <p className="text-caption text-neutral-600">{t("table.rating")}</p>
                      <p className="font-data tabular-nums text-body-sm font-semibold text-warning-700">
                        {t("scoreOutOfFive", { score: formatNum(item.rating, 0) })}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block rounded-xl border border-neutral-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-caption font-semibold uppercase text-neutral-600">
                  <tr>
                    <th className="px-4 py-3">{t("table.date")}</th>
                    <th className="px-4 py-3">{t("table.willUse")}</th>
                    <th className="px-4 py-3 text-right">{t("table.help")}</th>
                    <th className="px-4 py-3 text-right">{t("table.impact")}</th>
                    <th className="px-4 py-3 text-right">{t("table.rating")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {feedbackList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-body-sm text-neutral-600">
                        {t("noFeedback")}
                      </td>
                    </tr>
                  ) : (
                    feedbackList.map((item) => (
                      <tr key={item.id} className="hover:bg-neutral-50">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-body-sm font-medium text-neutral-900">{formatDate(item.createdAt)}</div>
                          <div className="text-caption text-neutral-600">{formatTime(item.createdAt)}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-flex rounded-full border px-3 py-1 text-caption font-semibold",
                              willUseBadgeClass(item.willUse),
                            )}
                          >
                            {t(`willUseOptions.${item.willUse}` as Parameters<typeof t>[0])}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-data tabular-nums text-body-sm font-medium text-neutral-900">
                          {t("scoreOutOfFive", { score: formatNum(item.helpInRealLife, 0) })}
                        </td>
                        <td className="px-4 py-3 text-right font-data tabular-nums text-body-sm font-medium text-neutral-900">
                          {t("scoreOutOfFive", { score: formatNum(item.positiveImpact, 0) })}
                        </td>
                        <td className="px-4 py-3 text-right font-data tabular-nums text-body-sm font-semibold text-warning-700">
                          {t("scoreOutOfFive", { score: formatNum(item.rating, 0) })}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {hasMore && (
            <div className="flex justify-center">
              <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} className="min-h-[48px]" />
            </div>
          )}
        </>
      )}

      <div className="space-y-4 pt-2">
        <h3 className="text-h4 font-semibold text-neutral-900">{t("writtenFeedback")}</h3>
        {writtenItems.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {writtenItems.map((item) => (
              <div key={`written-${item.id}`} className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
                  <span className="text-body-sm font-medium text-neutral-600">{formatDateTime(item.createdAt)}</span>
                  <span className="font-data tabular-nums text-body-sm font-semibold text-warning-700">
                    ★ {t("scoreOutOfFive", { score: formatNum(item.rating, 0) })}
                  </span>
                </div>

                {item.suggestions && (
                  <div>
                    <h4 className="text-caption font-semibold uppercase text-success-700 mb-1">
                      {t("suggestionsHeading")}
                    </h4>
                    <p className="text-body-sm text-neutral-800 whitespace-pre-wrap">{item.suggestions}</p>
                  </div>
                )}

                {item.dislikes && (
                  <div>
                    <h4 className="text-caption font-semibold uppercase text-error-700 mb-1">
                      {t("dislikesHeading")}
                    </h4>
                    <p className="text-body-sm text-neutral-800 whitespace-pre-wrap">{item.dislikes}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-10 text-center text-body-sm text-neutral-600">
            {t("noWrittenFeedback")}
          </div>
        )}
      </div>
    </div>
  );
}
