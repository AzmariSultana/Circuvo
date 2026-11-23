"use client";

import React, { useEffect, useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { getReferralDashboard, type ReferralDashboardData } from "@/lib/api/referrals";
import { resolveApiError } from "@/lib/apiError";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { portalType } from "@/components/portalType";

export function InviteSection() {
  const t = useTranslations("referralsPage");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const nf = new Intl.NumberFormat(intlLocale);

  const [data, setData] = useState<ReferralDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = React.useState(0);
  const feedbackTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFeedback = (msg: string) => {
    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    setCopiedMsg(msg);
    feedbackTimerRef.current = setTimeout(() => {
      setCopiedMsg(null);
      feedbackTimerRef.current = null;
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;
    getReferralDashboard()
      .then((res) => {
        if (!active) return;
        setError(null);
        setData(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(resolveApiError(err, tErrors, tFields, t("loadError")));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [retryKey, t, tErrors, tFields]);

  const handleLoadMore = async () => {
    if (!data?.nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(null);
    try {
      const res = await getReferralDashboard(data.nextCursor);
      setData((prev) => {
        if (!prev) return res;
        const existingIds = new Set(prev.history.map((item) => item.id));
        const appended = res.history.filter((item) => !existingIds.has(item.id));
        return {
          ...res,
          history: [...prev.history, ...appended],
        };
      });
    } catch (err: unknown) {
      setLoadMoreError(resolveApiError(err, tErrors, tFields, t("loadError")));
    } finally {
      setLoadingMore(false);
    }
  };

  // Clipboard access can be missing (non-HTTPS, older WebViews) or refused; say so instead of doing nothing.
  const copyText = (text: string, okMsg: string) => {
    setCopyError(null);
    try {
      void navigator.clipboard
        .writeText(text)
        .then(() => showFeedback(okMsg))
        .catch(() => setCopyError(t("copyFailed")));
    } catch {
      setCopyError(t("copyFailed"));
    }
  };

  const handleCopyCode = () => {
    if (data?.referralCode) {
      copyText(data.referralCode, t("codeCopied"));
    }
  };

  const handleShareLink = () => {
    if (data?.referralCode) {
      const link = `${window.location.origin}/signup?ref=${encodeURIComponent(data.referralCode)}`;
      if (navigator.share) {
        navigator
          .share({
            title: t("shareLinkTitle"),
            text: t("shareLinkText"),
            url: link,
          })
          .catch((err) => {
            if (err?.name !== "AbortError") {
              copyText(link, t("linkCopied"));
            }
          });
      } else {
        copyText(link, t("linkCopied"));
      }
    }
  };

  if (loading) {
    return (
      <div role="status" aria-label={t("loading")} className="flex flex-col gap-6 animate-pulse">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm">
          <div className="h-5 w-[176px] rounded bg-neutral-200" />
          <div className="mt-2 h-4 w-[288px] max-w-full rounded bg-neutral-100" />
          <div className="mt-4 h-12 w-[192px] rounded-xl bg-neutral-200" />
        </div>
        <div className="h-24 rounded-3xl border border-neutral-200 bg-white" />
        <div className="h-[160px] rounded-3xl border border-neutral-200 bg-white" />
        <div className="h-[200px] rounded-3xl border border-neutral-200 bg-white" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-error-500/30 bg-white p-5 shadow-sm">
        <ErrorBanner>{error || t("errorGeneric")}</ErrorBanner>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setError(null);
            setRetryKey((k) => k + 1);
          }}
          className="min-h-[48px] self-start rounded-xl border-2 border-primary-700 px-4 text-body-sm font-semibold text-primary-800 hover:bg-primary-50 transition-colors"
        >
          {t("retry")}
        </button>
      </div>
    );
  }

  const milestones = [
    { count: 10, reward: t("rewards.greenPoints", { points: 100 }) },
    { count: 20, reward: t("rewards.greenPoints", { points: 300 }) },
    { count: 30, reward: t("rewards.toteBag") },
    { count: 50, reward: t("rewards.treeSapling") },
  ];

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(intlLocale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Dhaka",
    });

  return (
    <div className="flex flex-col gap-6">
      {/* Referral code and sharing: the one thing to act on here, so it keeps its own card */}
      <section className="rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#F4FBF7] to-[#E6F6EE] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <h2 className={portalType.sectionTitle}>{t("yourReferralCode")}</h2>
            <p className="mt-0.5 text-body-sm text-neutral-600">{t("yourReferralCodeSubtitle")}</p>
            <div className="mt-4 inline-flex items-center rounded-2xl border-2 border-dashed border-[#147D64]/40 bg-white px-5 py-2.5">
              <span className="font-data text-h3 font-bold tracking-widest text-[#147D64]">{data.referralCode}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row md:shrink-0">
            <button
              type="button"
              onClick={handleShareLink}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#147D64] px-6 text-body-sm font-semibold text-white shadow-sm hover:bg-[#0F6550] transition-colors"
            >
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t("shareLinkBtn")}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-[#CBEAD9] bg-white px-6 text-body-sm font-semibold text-neutral-800 hover:bg-[#F5FAF7] transition-colors"
            >
              <Copy className="h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
              <span>{t("copyCodeBtn")}</span>
            </button>
          </div>
        </div>

        {copiedMsg && (
          <p className="mt-4 inline-flex items-center gap-2 rounded-xl border border-success-500/30 bg-white px-4 py-2 text-body-sm font-semibold text-success-700">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copiedMsg}</span>
          </p>
        )}
        {copyError && <ErrorBanner className="mt-4">{copyError}</ErrorBanner>}
      </section>

      {/* Numbers: one plain strip with dividers, not three cards */}
      <section
        aria-label={t("title")}
        className="grid grid-cols-1 divide-y divide-neutral-100 rounded-3xl border border-[#DFECE5] bg-white shadow-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        {[
          { label: t("stats.friendsInvited"), value: nf.format(data.friendsInvited), accent: false },
          { label: t("stats.successfulReferrals"), value: nf.format(data.successfulReferrals), accent: false },
          { label: t("stats.greenPointsEarned"), value: nf.format(data.referralPointsEarned), accent: true },
        ].map((s) => (
          <div key={s.label} className="px-5 py-5 sm:px-6">
            <p className={portalType.statLabel}>{s.label}</p>
            <p
              className={cn(
                portalType.statValue,
                s.accent ? "text-[#147D64]" : "text-neutral-900",
              )}
            >
              {s.value}
            </p>
          </div>
        ))}
      </section>

      {/* Milestones as one progress track across the page, not a stack of cards */}
      <section aria-labelledby="referrals-milestones" className="rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
        <h2 id="referrals-milestones" className={portalType.sectionTitle}>
          {t("milestoneRewards")}
        </h2>
        <ol className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {milestones.map((m, i) => {
            const prev = i === 0 ? 0 : milestones[i - 1].count;
            const fill = Math.max(0, Math.min(1, (data.successfulReferrals - prev) / (m.count - prev)));
            const achieved = data.successfulReferrals >= m.count;
            const claimed = data.milestonesClaimed.includes(m.count);
            return (
              <li key={m.count} className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-data text-caption font-bold",
                      achieved ? "bg-[#147D64] text-white" : "bg-[#EAF7F0] text-[#147D64]",
                    )}
                  >
                    {achieved ? <Check className="h-4 w-4" aria-hidden="true" /> : nf.format(m.count)}
                  </span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100" aria-hidden="true">
                    <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${Math.round(fill * 100)}%` }} />
                  </div>
                </div>
                <p className="mt-3 text-body-sm font-semibold leading-snug text-neutral-900">{m.reward}</p>
                <p className="mt-0.5 text-caption font-medium">
                  {claimed ? (
                    <span className="text-success-700">{t("milestoneClaimed")}</span>
                  ) : achieved ? (
                    <span className="text-[#147D64]">{t("milestoneAchieved")}</span>
                  ) : (
                    <span className="text-neutral-500">
                      {t("milestoneMoreToGo", { count: nf.format(m.count - data.successfulReferrals) })}
                    </span>
                  )}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* History: a plain list, full width */}
      <section aria-labelledby="referrals-history" className="rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
        <h2 id="referrals-history" className={portalType.sectionTitle}>
          {t("history.title")}
        </h2>

        {data.history.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-body-sm text-neutral-600">
            {t("history.empty")}
          </p>
        ) : (
          <>
            <ul className="mt-2 flex flex-col divide-y divide-neutral-100">
              {data.history.map((item) => {
                const pickupLabel = item.firstPickupStatusCode
                  ? t(`history.pickupStatuses.${item.firstPickupStatusCode}`)
                  : item.firstPickupStatus;
                const rewardLabel = item.rewardStatusCode
                  ? t(`history.rewardStatuses.${item.rewardStatusCode}`)
                  : item.rewardStatus;
                const pointsLabel =
                  item.greenPointsEarned === "+100"
                    ? `+${nf.format(100)}`
                    : item.greenPointsEarned === "0"
                      ? nf.format(0)
                      : item.greenPointsEarned;
                const earned = item.greenPointsEarned !== "0";
                return (
                  <li key={item.id} className="flex items-center gap-3 py-3.5">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF7F0] font-heading text-body-sm font-bold text-[#147D64]"
                      aria-hidden="true"
                    >
                      {item.friendName.trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body-sm font-semibold text-neutral-900">{item.friendName}</p>
                      <p className="mt-0.5 truncate text-caption text-neutral-500">
                        {formatDate(item.registrationDate)} · {t("history.firstPickup")}: {pickupLabel}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "hidden shrink-0 rounded-full px-2.5 py-0.5 text-caption font-semibold sm:inline-flex",
                        earned ? "bg-success-50 text-success-700" : "bg-neutral-100 text-neutral-600",
                      )}
                    >
                      {rewardLabel}
                    </span>
                    <span
                      className={cn(
                        "w-14 shrink-0 text-right font-data text-body font-bold tabular-nums",
                        earned ? "text-success-700" : "text-neutral-500",
                      )}
                      aria-label={`${t("history.columns.greenPoints")}: ${pointsLabel}`}
                    >
                      {pointsLabel}
                    </span>
                  </li>
                );
              })}
            </ul>

            {loadMoreError && <ErrorBanner className="mt-4">{loadMoreError}</ErrorBanner>}
            {data.nextCursor && (
              <div className="mt-4 flex justify-center">
                <LoadMoreButton
                  hasMore={Boolean(data.nextCursor)}
                  isLoading={loadingMore}
                  onClick={() => void handleLoadMore()}
                />
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
