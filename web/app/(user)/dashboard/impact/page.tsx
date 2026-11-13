"use client";

import { itemKg } from "@/lib/estimate";
import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRight,
  Award,
  BarChart3,
  Droplets,
  Leaf,
  Recycle,
  Sparkles,
  Wind,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorBanner } from "@/components/ErrorBanner";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import {
  BotanicalSproutSticker,
  ImpactHillsArtwork,
  MaterialCategorySticker,
  PineTreeBadgeIcon,
  RecycleBadgeIcon,
  SproutBadgeIcon,
} from "@/components/illustrations/EcoIllustrations";
import { listPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { getRewardsBalance, type RewardsBalance } from "@/lib/api/rewards";
import { resolveApiError } from "@/lib/apiError";

export default function RecyclingImpactPage() {
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const t = useTranslations("impactPage");
  const tSell = useTranslations("sell");
  const tCats = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  const [pickups, setPickups] = React.useState<PickupRequestSummary[] | null>(null);
  const [rewards, setRewards] = React.useState<RewardsBalance | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    Promise.allSettled([listPickups({ limit: 50 }), getRewardsBalance()])
      .then(([pickupsRes, rewardsRes]) => {
        if (!active) return;
        if (pickupsRes.status === "fulfilled") {
          setPickups(pickupsRes.value.items);
        } else {
          setLoadError(
            resolveApiError(
              pickupsRes.reason,
              tErrors,
              tFields,
              t("loadError"),
            ),
          );
        }
        if (rewardsRes.status === "fulfilled") {
          setRewards(rewardsRes.value);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(
          resolveApiError(err, tErrors, tFields, t("loadError")),
        );
      });
    return () => {
      active = false;
    };
  }, [tErrors, tFields]);

  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 });
  const completedPickups = (pickups ?? []).filter((p) => p.status === "COMPLETED");

  // Material breakdown
  const categoryTotals: Record<string, number> = {};
  let totalKg = 0;
  for (const p of completedPickups) {
    for (const item of p.items) {
      const w = itemKg(item);
      totalKg += w;
      categoryTotals[item.category] = (categoryTotals[item.category] ?? 0) + w;
    }
  }
  const roundedTotalKg = Math.round(totalKg * 10) / 10;
  const landfillAvoidedKg = Math.round(roundedTotalKg * 2 * 10) / 10;
  const co2SavedKg = Math.round(roundedTotalKg * 1.65 * 10) / 10;
  const waterSavedLiters = Math.round(roundedTotalKg * 18.5);
  const equivalentTrees = Math.max(0, Math.round(roundedTotalKg / 14.2));

  const sortedCategories = Object.entries(categoryTotals)
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1]);

  // 6-month cumulative / monthly trend
  const monthlyTrend = (() => {
    const now = new Date();
    const monthNames = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const points: { label: string; kg: number; co2Kg: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      let kg = 0;
      for (const p of completedPickups) {
        const dt = new Date(p.pickupDate);
        if (dt >= start && dt < end) {
          kg += p.items.reduce((acc, it) => acc + itemKg(it), 0);
        }
      }
      const rounded = Math.round(kg * 10) / 10;
      points.push({
        label: monthNames[start.getMonth()],
        kg: rounded,
        co2Kg: Math.round(rounded * 1.65 * 10) / 10,
      });
    }
    return points;
  })();

  const isLoading = pickups === null && !loadError;

  return (
    <HouseholdMain>
      {/* Atmospheric Mint-to-Emerald Hero Stage */}
      <section className="relative overflow-hidden rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] p-5 sm:p-6 lg:p-8 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)]">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-[#A7E3C6]/35 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-6">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-1 text-caption font-semibold text-primary-700 border border-[#C6E7D7] shadow-sm mb-3">
              <Leaf className="h-4 w-4 text-[#15803D]" aria-hidden="true" />
              <span>{t("badge")}</span>
            </span>
            <h1 className="font-heading text-h1 font-extrabold text-neutral-900 tracking-tight">
              {t("title")}
            </h1>
            <p className="mt-2 max-w-xl text-body-sm sm:text-body text-neutral-600 leading-relaxed">
              {t("subtitle")}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard/sell"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-primary-700 px-5 text-body-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-800"
              >
                <Recycle className="h-5 w-5" aria-hidden="true" />
                <span>{t("schedulePickup")}</span>
              </Link>
              <Link
                href="/dashboard/money#rewards"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#C5E3D4] bg-white/90 px-4 text-body-sm font-semibold text-neutral-800 hover:bg-white"
              >
                <Sparkles className="h-4 w-4 text-primary-700" aria-hidden="true" />
                <span>
                  {rewards
                    ? t("greenPointsValue", { points: nf.format(rewards.greenPointsBalance) })
                    : t("greenPointsFallback")}
                </span>
              </Link>
            </div>
          </div>

          {/* Right: Highlighted Impact Summary Card with Hills & Trees */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-3xl border border-white/90 bg-white/95 backdrop-blur-sm shadow-[0_8px_28px_-6px_rgba(13,87,71,0.1)]">
              <div className="p-5 pb-2">
                <div className="divide-y divide-neutral-100">
                  <div className="flex items-center gap-4 py-3">
                    <RecycleBadgeIcon />
                    <div>
                      <p className="font-data text-[22px] font-extrabold text-neutral-900 leading-tight">
                        {isLoading ? "—" : `${nf.format(roundedTotalKg)} kg`}
                      </p>
                      <p className="text-[13px] text-neutral-600 mt-1">
                        {t("metrics.totalRecycled")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 py-3">
                    <SproutBadgeIcon />
                    <div>
                      <p className="font-data text-[22px] font-extrabold text-neutral-900 leading-tight">
                        {isLoading ? "—" : `~${nf.format(landfillAvoidedKg)} kg`}
                      </p>
                      <p className="text-[13px] text-neutral-600 mt-1">
                        {t("metrics.landfillAvoided")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 py-3">
                    <PineTreeBadgeIcon />
                    <div>
                      <p className="font-data text-[22px] font-extrabold text-neutral-900 leading-tight">
                        {isLoading ? "—" : nf.format(equivalentTrees)}
                      </p>
                      <p className="text-[13px] text-neutral-600 mt-1">
                        {t("metrics.treesEquivalent")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="-mt-6 w-full">
                <ImpactHillsArtwork />
              </div>
            </div>
          </div>
        </div>

        {/* 4 Distinct Pastel-Gradient Environmental KPI Capsules */}
        <div className="relative z-10 mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-4 rounded-2xl border border-[#C8E8D8] bg-gradient-to-br from-[#E6F6EE] to-[#F5FBF8] p-4 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#147D64] shadow-sm">
              <Wind className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[13px] font-medium text-neutral-600">
                {t("kpi.co2Title")}
              </span>
              <p className="mt-1 font-data text-[22px] font-extrabold text-neutral-900 leading-none">
                ~{nf.format(co2SavedKg)} kg
              </p>
              <p className="mt-1 text-[12px] text-[#15803D] font-semibold">
                {t("kpi.co2Sub")}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-[#C7E0FA] bg-gradient-to-br from-[#E9F3FE] to-[#F6FAFF] p-4 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#2563EB] shadow-sm">
              <Droplets className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[13px] font-medium text-neutral-600">
                {t("kpi.waterTitle")}
              </span>
              <p className="mt-1 font-data text-[22px] font-extrabold text-neutral-900 leading-none">
                ~{nf.format(waterSavedLiters)} L
              </p>
              <p className="mt-1 text-[12px] text-[#1D5B9E] font-semibold">
                {t("kpi.waterSub")}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-[#CFE8C7] bg-gradient-to-br from-[#ECF7E8] to-[#F7FCF5] p-4 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#15803D] shadow-sm">
              <Recycle className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[13px] font-medium text-neutral-600">
                {t("kpi.pickupsTitle")}
              </span>
              <p className="mt-1 font-data text-[22px] font-extrabold text-neutral-900 leading-none">
                {nf.format(completedPickups.length)}
              </p>
              <p className="mt-1 text-[12px] text-[#15803D] font-semibold">
                {t("kpi.pickupsSub")}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-[#D8CFF8] bg-gradient-to-br from-[#F0ECFD] to-[#F8F6FE] p-4 shadow-sm">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#6D28D9] shadow-sm">
              <Award className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[13px] font-medium text-neutral-600">
                {t("kpi.tierTitle")}
              </span>
              <p className="mt-1 font-heading text-[20px] font-extrabold text-neutral-900 leading-none">
                {rewards?.membershipLevel ?? "BRONZE"}
              </p>
              <p className="mt-1 text-[12px] text-[#6D28D9] font-semibold">
                {t("kpi.tierSub", { points: nf.format(rewards?.totalGreenPoints ?? 0) })}
              </p>
            </div>
          </div>
        </div>
      </section>

      {loadError && <ErrorBanner>{loadError}</ErrorBanner>}

      {/* 12-Col Bento Grid: Monthly Impact Curve + Material Breakdown with Stickers */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <section className="rounded-3xl border border-neutral-200/80 bg-gradient-to-b from-white via-white to-[#F9FCFA] p-5 sm:p-6 shadow-sm lg:col-span-7">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="h-5 w-5 text-primary-600" aria-hidden="true" />
            <div>
              <h2 className="font-heading text-h3 font-bold text-neutral-900">
                {t("trend.title")}
              </h2>
              <p className="text-caption text-neutral-500">
                {t("trend.subtitle")}
              </p>
            </div>
          </div>

          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrend} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="impactAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#147D64" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#147D64" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E5EBE8" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748B", fontSize: 12 }}
                  unit=" kg"
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "#18252B",
                    border: "none",
                    borderRadius: "10px",
                    color: "#FFFFFF",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="kg"
                  name="Recycled (kg)"
                  stroke="#147D64"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#impactAreaGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Right 5 Cols: Material Breakdown with Stickers */}
        <section className="rounded-3xl border border-[#D4ECE0] bg-gradient-to-b from-white via-white to-[#EEF8F3] p-5 sm:p-6 shadow-sm lg:col-span-5">
          <h2 className="font-heading text-h3 font-bold text-neutral-900 mb-1">
            {t("materials.title")}
          </h2>
          <p className="text-caption text-neutral-500 mb-4">
            {t("materials.subtitle")}
          </p>

          {sortedCategories.length === 0 ? (
            <div className="rounded-2xl border border-[#CBEAD9] bg-gradient-to-br from-[#EAF7F1] to-[#F5FBF8] p-5 text-center">
              <BotanicalSproutSticker className="mx-auto" />
              <p className="mt-2 font-heading text-body font-bold text-neutral-900">
                {t("materials.emptyTitle")}
              </p>
              <p className="mt-1 text-body-sm text-neutral-600">
                {t("materials.emptyDescription")}
              </p>
              <Link
                href="/dashboard/sell"
                className="mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary-700 px-5 text-body-sm font-semibold text-white hover:bg-primary-800"
              >
                <span>{t("materials.sellNow")}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedCategories.map(([cat, weight]) => {
                const share = roundedTotalKg > 0 ? Math.round((weight / roundedTotalKg) * 100) : 0;
                const label = ["PAPER", "PLASTIC", "METAL", "GLASS", "ELECTRONIC", "OTHER"].includes(
                  cat,
                )
                  ? tSell(`items.${cat as "PAPER"}`)
                  : tCats(`${cat as "ORGANIC"}.label`);
                return (
                  <div
                    key={cat}
                    className="flex items-center gap-3 rounded-2xl border border-[#DFECE5] bg-white/95 p-3 shadow-sm"
                  >
                    <MaterialCategorySticker category={cat} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-heading text-body-sm font-bold text-neutral-900 truncate">
                          {label}
                        </span>
                        <span className="font-data text-body-sm font-extrabold text-[#15803D]">
                          {nf.format(Math.round(weight * 10) / 10)} kg ({share}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                        <div
                          className="h-full rounded-full bg-primary-600 transition-all duration-500"
                          style={{ width: `${Math.max(6, share)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* UN Sustainable Development Goals Contribution */}
      <section className="rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#F4FBF7] to-[#E2F5EC] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B6E2CC] bg-white/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#147D64] mb-1.5">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("sdgs.badge")}</span>
            </span>
            <h2 className="font-heading text-h3 font-bold text-[#152822]">
              {t("sdgs.title")}
            </h2>
          </div>
          <span className="text-caption font-semibold text-[#526B62]">
            {t("sdgs.calculatedFrom", { count: nf.format(completedPickups.length) })}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              code: "SDG 11",
              color: "#D97706",
              title: t("sdgs.sdg11Title"),
              metric: `${nf.format(landfillAvoidedKg)} kg`,
              desc: t("sdgs.sdg11Desc"),
            },
            {
              code: "SDG 12",
              color: "#B45309",
              title: t("sdgs.sdg12Title"),
              metric: `${nf.format(roundedTotalKg)} kg`,
              desc: t("sdgs.sdg12Desc"),
            },
            {
              code: "SDG 13",
              color: "#15803D",
              title: t("sdgs.sdg13Title"),
              metric: `${nf.format(co2SavedKg)} kg CO₂`,
              desc: t("sdgs.sdg13Desc"),
            },
            {
              code: "SDG 14",
              color: "#0284C7",
              title: t("sdgs.sdg14Title"),
              metric: `${nf.format(Math.round((categoryTotals["PLASTIC"] ?? 0) * 10) / 10)} kg`,
              desc: t("sdgs.sdg14Desc"),
            },
          ].map((sdg) => (
            <div
              key={sdg.code}
              className="rounded-2xl border border-[#DFECE5] bg-white/95 p-4 shadow-sm flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-extrabold text-white"
                  style={{ backgroundColor: sdg.color }}
                >
                  {sdg.code}
                </span>
                <span className="font-data text-[16px] font-extrabold text-[#152822] tabular-nums">
                  {sdg.metric}
                </span>
              </div>
              <div>
                <h3 className="font-heading text-[14px] font-bold text-[#152822]">{sdg.title}</h3>
                <p className="text-[12px] text-[#526B62] mt-0.5">{sdg.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </HouseholdMain>
  );
}
