"use client";

import React, { useEffect, useState } from "react";
import { Check, CheckCircle2, Copy, Gift, Share2, Sparkles, Trophy, Users } from "lucide-react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LoadMoreButton } from "@/components/LoadMoreButton";
import { getReferralDashboard, type ReferralDashboardData } from "@/lib/api/referrals";
import { resolveApiError } from "@/lib/apiError";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { BotanicalSproutSticker } from "@/components/illustrations/EcoIllustrations";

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

  const handleCopyCode = () => {
    if (data?.referralCode) {
      void navigator.clipboard.writeText(data.referralCode).then(() => {
        showFeedback(t("codeCopied"));
      });
    }
  };

  const handleShareLink = () => {
    if (data?.referralCode) {
      const link = `${window.location.origin}/signup?ref=${data.referralCode}`;
      if (navigator.share) {
        navigator
          .share({
            title: t("shareLinkTitle"),
            text: t("shareLinkText"),
            url: link,
          })
          .catch((err) => {
            if (err.name !== "AbortError") {
              void navigator.clipboard.writeText(link).then(() => {
                showFeedback(t("linkCopied"));
              });
            }
          });
      } else {
        void navigator.clipboard.writeText(link).then(() => {
          showFeedback(t("linkCopied"));
        });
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded-2xl border border-neutral-200 bg-white p-5" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-[256px] rounded-2xl border border-neutral-200 bg-white" />
          <div className="h-[256px] rounded-2xl border border-neutral-200 bg-white" />
        </div>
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
      {/* Referral Code & Share Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#D7F0E3] p-5 sm:p-6 shadow-sm">
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#B6E2CC] bg-white/90 px-3 py-1 text-caption font-bold uppercase tracking-wider text-[#147D64] mb-2">
              <Gift className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("yourReferralCode")}</span>
            </div>
            <h2 className="font-heading text-h3 font-bold text-[#152822]">{t("yourReferralCode")}</h2>
            <p className="mt-1 text-body-sm text-[#526B62] max-w-xl">{t("yourReferralCodeSubtitle")}</p>
            <div className="mt-4 inline-flex items-center rounded-2xl border-2 border-dashed border-[#147D64]/40 bg-white/95 px-5 py-3 shadow-sm">
              <span className="font-data text-h3 font-bold tracking-widest text-[#147D64]">
                {data.referralCode}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row shrink-0">
            <button
              type="button"
              onClick={handleShareLink}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#147D64] px-6 text-body-sm font-semibold text-white shadow-sm hover:bg-[#0F6550] transition-colors"
            >
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t("shareLinkBtn")}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[#CBEAD9] bg-white px-6 text-body-sm font-semibold text-[#152822] hover:bg-[#F5FAF7] transition-colors"
            >
              <Copy className="h-4 w-4 shrink-0 text-[#147D64]" aria-hidden="true" />
              <span>{t("copyCodeBtn")}</span>
            </button>
          </div>
        </div>

        <BotanicalSproutSticker className="pointer-events-none absolute -bottom-3 -right-3 hidden h-28 w-28 opacity-40 sm:block" />

        {copiedMsg && (
          <p className="relative z-10 mt-4 inline-flex items-center gap-2 rounded-xl border border-success-500/30 bg-white px-4 py-2 text-body-sm font-semibold text-success-700 shadow-sm">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copiedMsg}</span>
          </p>
        )}
      </section>

      {/* 3-Column KPI Stat Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("stats.friendsInvited")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-info-50 text-info-700">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 font-data text-data-xl font-bold tabular-nums text-neutral-900 leading-none">
            {nf.format(data.friendsInvited)}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("stats.successfulReferrals")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-success-50 text-success-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 font-data text-data-xl font-bold tabular-nums text-neutral-900 leading-none">
            {nf.format(data.successfulReferrals)}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-body-sm font-medium text-neutral-600">{t("stats.greenPointsEarned")}</span>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 font-data text-data-xl font-bold tabular-nums text-primary-700 leading-none">
            {nf.format(data.referralPointsEarned)}
          </p>
        </div>
      </section>

      {/* Milestones and history side by side, same height */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
        <section
          aria-labelledby="referrals-milestones"
          className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning-50 text-warning-700 border border-warning-500/30">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 id="referrals-milestones" className="font-heading text-h4 font-bold text-neutral-900">
              {t("milestoneRewards")}
            </h3>
          </div>

          <ul className="flex flex-col gap-3">
            {milestones.map((m) => {
              const achieved = data.successfulReferrals >= m.count;
              const claimed = data.milestonesClaimed.includes(m.count);
              const progress = Math.min(100, Math.round((data.successfulReferrals / m.count) * 100));

              return (
                <li key={m.count} className="flex items-center gap-3 rounded-xl border border-neutral-200 px-4 py-3">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-data text-body-sm font-bold",
                      achieved ? "bg-primary-100 text-primary-800" : "bg-neutral-100 text-neutral-700",
                    )}
                  >
                    {nf.format(m.count)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0 truncate text-body-sm font-semibold text-neutral-900" title={m.reward}>
                        {m.reward}
                      </p>
                      <span className="shrink-0 text-caption font-semibold">
                        {claimed ? (
                          <span className="inline-flex items-center gap-1 text-success-700">
                            <Check className="h-3 w-3" aria-hidden="true" />
                            {t("milestoneClaimed")}
                          </span>
                        ) : achieved ? (
                          <span className="text-primary-700">{t("milestoneAchieved")}</span>
                        ) : (
                          <span className="text-neutral-500">
                            {t("milestoneMoreToGo", { count: nf.format(m.count - data.successfulReferrals) })}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-neutral-100" aria-hidden="true">
                      <div
                        className={cn("h-full rounded-full", achieved ? "bg-success-500" : "bg-primary-500")}
                        style={{ width: `${Math.max(progress, 2)}%` }}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-labelledby="referrals-history"
          className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 shadow-sm"
        >
          <div className="flex items-center gap-3 mb-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 border border-primary-100">
              <Gift className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 id="referrals-history" className="font-heading text-h4 font-bold text-neutral-900">
              {t("history.title")}
            </h3>
          </div>

          {data.history.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-50/70 p-8 text-center text-body-sm text-neutral-600">
              {t("history.empty")}
            </div>
          ) : (
            <>
              {/* One row per friend: name and date, status chips, points. No sideways scrolling. */}
              <ul className="flex flex-col gap-3">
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
                    <li key={item.id} className="flex items-center gap-3 rounded-xl border border-neutral-200 px-4 py-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 font-heading text-body-sm font-bold text-primary-700"
                        aria-hidden="true"
                      >
                        {item.friendName.trim().charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body-sm font-semibold text-neutral-900">{item.friendName}</p>
                        <p className="text-caption text-neutral-500">{formatDate(item.registrationDate)}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-caption font-medium">
                          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-neutral-700">
                            {t("history.firstPickup")}: {pickupLabel}
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-0.5",
                              earned ? "bg-success-50 text-success-700" : "bg-neutral-100 text-neutral-700",
                            )}
                          >
                            {rewardLabel}
                          </span>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 font-data text-body font-bold tabular-nums",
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
    </div>
  );
}
