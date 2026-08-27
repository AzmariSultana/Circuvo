"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { Eye, EyeOff } from "lucide-react";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageHeader } from "@/components/PageHeader";
import { PageContainer } from "@/components/PageContainer";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { listFeedback, getFeedbackStats, type FeedbackStats } from "@/lib/api/feedback";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { cn } from "@/lib/utils";

export default function AdminFeedbackPage() {
  const t = useTranslations("adminFeedback");
  const { user, isLoading: isAuthLoading } = useRequireRole(["ADMIN"], {
    loginRedirectTo: "/admin/login",
    forbiddenRedirectTo: "/admin/login",
  });

  const fetchPage = React.useCallback((cursor: string | undefined) => listFeedback({ cursor }), []);
  const { items: feedbackList, isInitialLoading, isLoading: isLoadingMore, hasMore, loadMore, error: listError } =
    useCursorPagination(fetchPage, { pollIntervalMs: 30000 });

  const [stats, setStats] = React.useState<FeedbackStats | null>(null);
  const [statsError, setStatsError] = React.useState<string | null>(null);

  const [showQR, setShowQR] = React.useState(false);
  const [isLinkVisible, setIsLinkVisible] = React.useState(false);
  const feedbackUrl = typeof window !== "undefined" ? `${window.location.origin}/feedback` : "";
  const qrRef = React.useRef<SVGSVGElement>(null);

  React.useEffect(() => {
    if (!user) return;
    
    const loadStats = () => {
      getFeedbackStats()
        .then(setStats)
        .catch(() => setStatsError(t("errorLoading")));
    };

    loadStats();
    const interval = setInterval(loadStats, 30000);
    return () => clearInterval(interval);
  }, [user, t]);

  if (isAuthLoading) {
    return <div className="p-8 text-center text-neutral-500">{t("loading")}</div>;
  }
  if (!user || user.role !== "ADMIN") {
    return null;
  }
  if (isInitialLoading) {
    return <div className="p-8 text-center text-neutral-500">{t("loading")}</div>;
  }

  const errorMsg = listError ? t("errorLoading") : null;

  const averageScoreRows = stats
    ? [
        { label: t("helpfulLabel"), value: stats.averages.helpful, color: "bg-sky-500" },
        { label: t("impactLabel"), value: stats.averages.impact, color: "bg-emerald-500" },
        { label: t("ratingLabel"), value: stats.averages.rating, color: "bg-amber-500" },
      ]
    : [];

  return (
    <PageContainer className="py-8 lg:py-10 max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-0">
        <PageHeader title={t("title")} subtitle={t("subtitle")} className="mb-0" />
        <Button onClick={() => setShowQR(!showQR)} variant={showQR ? "secondary" : "primary"} className="shrink-0">
          {t("generateQR")}
        </Button>
      </div>

      {showQR && (
        <Card className="p-6 md:p-8 flex flex-col md:flex-row items-center gap-8 bg-neutral-50/50">
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-neutral-100">
            <QRCodeSVG
              ref={qrRef}
              value={feedbackUrl}
              size={200}
              level="H"
              includeMargin={true}
            />
          </div>
          <div className="flex-1 space-y-4">
            <div>
              <h3 className="text-xl font-bold text-neutral-900">{t("qrTitle")}</h3>
              <p className="text-neutral-500 mt-1">{t("qrDescription")}</p>
            </div>
            <div className="flex items-center gap-2">
              <code
                className={cn(
                  "flex-1 bg-white border border-neutral-200 px-4 py-3 rounded-lg text-sm text-neutral-700 truncate",
                  isLinkVisible ? "select-all" : "blur-sm select-none",
                )}
              >
                {feedbackUrl}
              </code>
              <button
                type="button"
                onClick={() => setIsLinkVisible((v) => !v)}
                aria-label={isLinkVisible ? t("hideLink") : t("showLink")}
                className="shrink-0 p-2.5 rounded-lg border border-neutral-200 bg-white text-neutral-500 hover:text-neutral-700 hover:border-neutral-300 transition-colors focus:outline-none focus-visible:shadow-focus"
              >
                <Icon icon={isLinkVisible ? EyeOff : Eye} size="sm" />
              </button>
              <Button
                variant="secondary"
                onClick={() => navigator.clipboard.writeText(feedbackUrl)}
              >
                {t("copy")}
              </Button>
            </div>
            <p className="text-xs text-neutral-400">{t("linkHiddenHint")}</p>
          </div>
        </Card>
      )}

      {statsError ? (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl">{statsError}</div>
      ) : stats && stats.total > 0 ? (
        <Card className="p-6">
          <div className="flex justify-between items-start mb-6">
            <h2 className="text-lg font-semibold text-neutral-900">{t("averageScores")}</h2>
            <p className="text-sm text-neutral-500">{t("submissions", { count: stats.total })}</p>
          </div>
          <div className="flex flex-col gap-5">
            {averageScoreRows.map((row) => (
              <div key={row.label}>
                <div className="flex justify-between items-baseline mb-1.5">
                  <span className="text-sm font-medium text-neutral-700">{row.label}</span>
                  <span className="text-sm font-semibold text-neutral-900">{row.value.toFixed(1)} / 5</span>
                </div>
                <div className="h-2 w-full rounded-full bg-neutral-100 overflow-hidden">
                  <div
                    className={cn("h-full rounded-full", row.color)}
                    style={{ width: `${(row.value / 5) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : stats ? (
        <Card className="p-12 text-center text-neutral-500 bg-neutral-50/50">
          {t("noFeedback")}
        </Card>
      ) : null}

      {errorMsg ? (
        <div className="bg-red-50 text-red-600 p-4 rounded-xl">{errorMsg}</div>
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-neutral-600">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs font-semibold uppercase text-neutral-500">
                  <tr>
                    <th className="px-6 py-4">{t("table.date")}</th>
                    <th className="px-6 py-4">{t("table.willUse")}</th>
                    <th className="px-6 py-4 text-center">{t("table.help")}</th>
                    <th className="px-6 py-4 text-center">{t("table.impact")}</th>
                    <th className="px-6 py-4 text-center">{t("table.rating")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {feedbackList.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-neutral-500">
                        {t("noFeedback")}
                      </td>
                    </tr>
                  ) : (
                    feedbackList.map((item) => {
                      const dateObj = new Date(item.createdAt);
                      const formattedDate = dateObj.toLocaleDateString();
                      const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                      return (
                        <tr key={item.id} className="hover:bg-neutral-50/50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap text-neutral-900 font-medium">
                            <div>{formattedDate}</div>
                            <div className="text-xs text-neutral-400 font-normal mt-0.5">{formattedTime}</div>
                          </td>
                          <td className="px-6 py-4">
                            <span className={cn(
                              "px-2.5 py-0.5 rounded-full text-xs font-medium",
                              item.willUse === "YES" ? "bg-green-100 text-green-800" : item.willUse === "NO" ? "bg-red-100 text-red-800" : "bg-yellow-100 text-yellow-800"
                            )}>
                              {item.willUse}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-center font-medium">
                            {item.helpInRealLife}/5
                          </td>
                          <td className="px-6 py-4 text-center font-medium">
                            {item.positiveImpact}/5
                          </td>
                          <td className="px-6 py-4 text-center font-medium text-yellow-600">
                            {item.rating}/5
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {hasMore && (
            <div className="flex justify-center">
              <LoadMoreButton hasMore={hasMore} isLoading={isLoadingMore} onClick={loadMore} />
            </div>
          )}
        </>
      )}

      <div className="mt-8">
        <h2 className="text-xl font-bold text-neutral-900 mb-6">{t("writtenFeedback")}</h2>
        {feedbackList.some(item => item.suggestions || item.dislikes) ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {feedbackList
              .filter(item => item.suggestions || item.dislikes)
              .map(item => {
                const dateObj = new Date(item.createdAt);
                const formattedDate = dateObj.toLocaleDateString();
                const formattedTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                return (
                  <Card key={`written-${item.id}`} className="p-6">
                    <div className="flex items-center justify-between mb-4 pb-4 border-b border-neutral-100">
                      <span className="text-sm font-medium text-neutral-500">
                        {formattedDate} at {formattedTime}
                      </span>
                      <span className="flex items-center gap-1 text-sm font-semibold text-yellow-600">
                        ★ {item.rating}/5
                      </span>
                    </div>

                    <div className="space-y-4">
                      {item.suggestions && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-green-600 mb-1">{t("suggestionsHeading")}</h4>
                          <p className="text-neutral-700 text-sm whitespace-pre-wrap">{item.suggestions}</p>
                        </div>
                      )}

                      {item.dislikes && (
                        <div>
                          <h4 className="text-xs font-semibold uppercase tracking-wider text-red-600 mb-1">{t("dislikesHeading")}</h4>
                          <p className="text-neutral-700 text-sm whitespace-pre-wrap">{item.dislikes}</p>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
          </div>
        ) : (
          <Card className="p-12 text-center text-neutral-500 bg-neutral-50/50">
            {t("noWrittenFeedback")}
          </Card>
        )}
      </div>
    </PageContainer>
  );
}
