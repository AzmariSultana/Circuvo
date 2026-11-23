"use client";

import { itemKg } from "@/lib/estimate";
import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Leaf, Recycle } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ErrorBanner } from "@/components/ErrorBanner";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { ImpactChartArtwork } from "@/components/illustrations/ImpactChartArtwork";
import { listPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { getHouseholdStats, type HouseholdStats } from "@/lib/api/users";
import { resolveApiError } from "@/lib/apiError";
import { cn } from "@/lib/utils";
import { portalType } from "@/components/portalType";

export default function RecyclingImpactPage() {
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const t = useTranslations("impactPage");
  const tSell = useTranslations("sell");
  const tCats = useTranslations("wasteCategories");
  const tErrors = useTranslations("apiErrors");
  const tFields = useTranslations("apiErrorFields");

  // Server totals over every completed pickup; the latest page of pickups is only a fallback.
  const [householdStats, setHouseholdStats] = React.useState<HouseholdStats | null>(null);
  const [pickups, setPickups] = React.useState<PickupRequestSummary[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let active = true;
    getHouseholdStats()
      .then((stats) => {
        if (active) setHouseholdStats(stats);
      })
      .catch(() =>
        listPickups({ limit: 100 }).then((res) => {
          if (active) setPickups(res.items);
        }),
      )
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(resolveApiError(err, tErrors, tFields, t("loadError")));
      });
    return () => {
      active = false;
    };
  }, [t, tErrors, tFields]);

  const nf = new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1 });
  const completedPickups = (pickups ?? []).filter((p) => p.status === "COMPLETED");
  const completedCount = householdStats?.completedPickupsCount ?? completedPickups.length;

  // Material breakdown
  const categoryTotals: Record<string, number> = {};
  let totalKg = 0;
  if (householdStats) {
    for (const c of householdStats.categoryKg) categoryTotals[c.category] = c.kg;
    totalKg = householdStats.totalKg;
  } else {
    for (const p of completedPickups) {
      for (const item of p.items) {
        const w = itemKg(item);
        totalKg += w;
        categoryTotals[item.category] = (categoryTotals[item.category] ?? 0) + w;
      }
    }
  }
  const roundedTotalKg = Math.round(totalKg * 10) / 10;
  // Only recorded weights: no CO₂/water/tree multipliers (unverified claims).

  const sortedCategories = Object.entries(categoryTotals)
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1]);

  // 6-month cumulative / monthly trend
  const monthlyTrend = (() => {
    // Month names in the page's language (Bangla months in Bangla mode).
    const monthFmt = new Intl.DateTimeFormat(intlLocale, { month: "short" });
    if (householdStats) {
      return householdStats.monthlyKg.map((m) => {
        const [y, mo] = m.month.split("-").map(Number);
        // Mid-month so the label is the same month in any timezone.
        return { label: monthFmt.format(new Date(Date.UTC(y, mo - 1, 15))), kg: Math.round(m.kg * 10) / 10 };
      });
    }
    const now = new Date();
    const points: { label: string; kg: number }[] = [];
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
        label: monthFmt.format(start),
        kg: rounded,
      });
    }
    return points;
  })();

  const isLoading = householdStats === null && pickups === null && !loadError;
  const plasticKg = Math.round((categoryTotals["PLASTIC"] ?? 0) * 10) / 10;

  // The three headline numbers, all straight from recorded (weighed) pickups.
  const stats: { label: string; value: string }[] = [
    { label: t("metrics.totalRecycled"), value: isLoading ? "–" : `${nf.format(roundedTotalKg)} ${t("unitKg")}` },
    { label: t("kpi.pickupsTitle"), value: isLoading ? "–" : nf.format(completedCount) },
    { label: t("metrics.plasticSold"), value: isLoading ? "–" : `${nf.format(plasticKg)} ${t("unitKg")}` },
  ];

  return (
    <HouseholdMain>
      {/* Header, same pattern as the other portal pages */}
      <header className="relative overflow-hidden rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] p-5 sm:p-6 lg:p-7 shadow-[0_12px_36px_-8px_rgba(20,125,100,0.08)] flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-[#A7E3C6]/35 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative z-10 min-w-0 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-caption font-bold text-[#147D64] border border-[#C6E7D7] shadow-sm mb-2">
            <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("badge")}</span>
          </span>
          <h1 className={portalType.pageTitle}>
            {t("title")}
          </h1>
          <p className={portalType.pageIntro}>{t("subtitle")}</p>
          <Link
            href="/dashboard/sell"
            className="mt-4 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[#147D64] px-6 text-body-sm font-bold text-white shadow-sm transition-colors hover:bg-[#0F6550]"
          >
            <Recycle className="h-4 w-4" aria-hidden="true" />
            <span>{t("schedulePickup")}</span>
          </Link>
        </div>
        <div className="relative z-10 hidden w-[220px] shrink-0 lg:block xl:w-[250px]">
          <ImpactChartArtwork label={t("heroVisualAlt")} className="h-auto w-full" />
        </div>
      </header>

      {loadError && <ErrorBanner>{loadError}</ErrorBanner>}

      {/* Headline numbers: one plain strip with dividers, not separate cards */}
      <section
        aria-label={t("title")}
        className="grid grid-cols-1 divide-y divide-neutral-100 rounded-3xl border border-[#DFECE5] bg-white shadow-sm sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        {stats.map((s) => (
          <div key={s.label} className="px-5 py-5 sm:px-6">
            <p className={portalType.statLabel}>{s.label}</p>
            <p className={`${portalType.statValue} text-neutral-900`}>{s.value}</p>
          </div>
        ))}
      </section>

      {/* Monthly bars and the material breakdown, side by side at the same height */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-stretch">
        <section className="flex flex-col rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className={portalType.sectionTitle}>{t("trend.title")}</h2>
              <p className="mt-0.5 text-caption text-neutral-500">{t("trend.subtitle")}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="font-data text-[22px] font-bold leading-tight tabular-nums text-[#147D64]">
                {nf.format(Math.round(monthlyTrend.reduce((a, m) => a + m.kg, 0) * 10) / 10)} {t("unitKg")}
              </p>
              <p className="text-caption text-neutral-500">{t("trend.total")}</p>
            </div>
          </div>

          <div className="mt-5 h-[260px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyTrend} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#E5EBE8" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748B", fontSize: 12 }} unit={` ${t("unitKg")}`} tickFormatter={(v: number) => nf.format(v)} />
                <RechartsTooltip
                  cursor={{ fill: "#F2FAF6" }}
                  contentStyle={{
                    backgroundColor: "#18252B",
                    border: "none",
                    borderRadius: "10px",
                    color: "#FFFFFF",
                    fontSize: "12px",
                  }}
                  itemStyle={{ color: "#FFFFFF" }}
                  labelStyle={{ color: "#C9E9DA" }}
                />
                <Bar dataKey="kg" name={t("trend.seriesName")} fill="#147D64" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="flex flex-col rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
          <h2 className={portalType.sectionTitle}>{t("materials.title")}</h2>
          <p className="mt-0.5 text-caption text-neutral-500">{t("materials.subtitle")}</p>

          {sortedCategories.length === 0 ? (
            <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 p-8 text-center">
              <p className="font-heading text-body !font-semibold text-neutral-900">{t("materials.emptyTitle")}</p>
              <p className="mt-1 max-w-sm text-body-sm text-neutral-600">{t("materials.emptyDescription")}</p>
            </div>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-neutral-100">
              {sortedCategories.map(([cat, weight]) => {
                const share = roundedTotalKg > 0 ? Math.round((weight / roundedTotalKg) * 100) : 0;
                const label = ["PAPER", "PLASTIC", "METAL", "GLASS", "ELECTRONIC", "OTHER"].includes(cat)
                  ? tSell(`items.${cat as "PAPER"}`)
                  : tCats(`${cat as "ORGANIC"}.label`);
                return (
                  <li key={cat} className="flex items-center gap-3 py-3">
                    <MaterialCategorySticker category={cat} className="h-8 w-9 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="truncate text-body-sm font-semibold text-neutral-900" title={label}>
                          {label}
                        </span>
                        <span className="shrink-0 whitespace-nowrap text-body-sm tabular-nums">
                          <span className="font-semibold text-neutral-900">{nf.format(Math.round(weight * 10) / 10)} {t("unitKg")}</span>
                          <span className="ml-1.5 text-neutral-500">{nf.format(share)}%</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100" aria-hidden="true">
                        <div className="h-full rounded-full bg-[#147D64]" style={{ width: `${Math.max(3, share)}%` }} />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* UN goals this recycling supports. Only alignment plus the scale's own numbers: no claims about
          outcomes we can't verify (that is why SDG 14 "plastic kept out of waterways" is not here). */}
      <section aria-labelledby="impact-goals" className="rounded-3xl border border-[#DFECE5] bg-white p-5 sm:p-6 shadow-sm">
        <h2 id="impact-goals" className={portalType.sectionTitle}>
          {t("sdgs.title")}
        </h2>
        <p className="mt-0.5 text-caption text-neutral-500">{t("sdgs.subtitle")}</p>

        <ul className="mt-4 grid grid-cols-1 divide-y divide-neutral-100 md:grid-cols-2 md:divide-x md:divide-y-0">
          {[
            {
              code: "12",
              color: "#BF8B2E",
              title: t("sdgs.sdg12Title"),
              target: t("sdgs.sdg12Target"),
              value: t("sdgs.sdg12Value", { kg: nf.format(roundedTotalKg) }),
            },
            {
              code: "11",
              color: "#FD9D24",
              title: t("sdgs.sdg11Title"),
              target: t("sdgs.sdg11Target"),
              value: t("sdgs.sdg11Value", { count: completedCount }),
            },
          ].map((g, i) => (
            <li key={g.code} className={cn("flex items-start gap-4 py-4", i === 0 ? "md:pr-6" : "md:pl-6")}>
              <span
                className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: g.color }}
                aria-hidden="true"
              >
                <span className="text-[9px] font-bold uppercase leading-none tracking-wide">{t("sdgs.sdgShort")}</span>
                <span className="font-heading text-[18px] font-extrabold leading-tight">{nf.format(Number(g.code))}</span>
              </span>
              <div className="min-w-0">
                <h3 className="text-body-sm font-semibold text-neutral-900">
                  <span className="sr-only">{t("sdgs.sdgShort")} {nf.format(Number(g.code))}: </span>
                  {g.title}
                </h3>
                <p className="mt-0.5 text-caption text-neutral-500">{g.target}</p>
                <p className="mt-2 text-body-sm font-semibold text-[#147D64]">{isLoading ? "–" : g.value}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </HouseholdMain>
  );
}
