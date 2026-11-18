"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, useInView, animate, useMotionValue, useTransform } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { PageContainer } from "@/components/PageContainer";
import { Recycle, Truck, Banknote, Users, Leaf } from "lucide-react";
import { parseLandingStats, type LandingStats } from "@/lib/landingStats";
import { landingType } from "@/components/landingType";
import { DhakaProgressArtwork } from "@/components/illustrations/DhakaProgressArtwork";

const MIN_PICKUPS_TO_SHOW_STATS = 25;

function AnimatedCounter({ value, duration = 2 }: { value: number; duration?: number }) {
  const locale = useLocale();
  const intlLocale = locale === "bn" ? "bn-BD" : "en-BD";
  const nf = React.useMemo(() => new Intl.NumberFormat(intlLocale), [intlLocale]);
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => nf.format(Math.floor(latest)));
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -50px 0px" });

  useEffect(() => {
    if (inView) {
      const controls = animate(count, value, { duration, ease: "easeOut" });
      return controls.stop;
    }
  }, [value, inView, duration, count]);

  return <motion.span ref={ref}>{rounded}</motion.span>;
}

export function ImpactSection({ initialStats }: { initialStats?: LandingStats | null }) {
  const t = useTranslations("impactSection");
  const [clientStats, setClientStats] = useState<LandingStats | null>(null);
  const [statsUnavailable, setStatsUnavailable] = useState(false);

  useEffect(() => {
    // Only fetch on client if we didn't get stats from the server
    if (!initialStats) {
      async function fetchStats() {
        try {
          // Use same-origin API route so adblockers can't block it
          const res = await fetch(`/api/stats`);
          if (!res.ok) throw new Error("Failed to fetch stats");
          setClientStats(parseLandingStats((await res.json()).data));
        } catch {
          // Show the launch note rather than misleading zeros when the numbers can't load.
          setStatsUnavailable(true);
        }
      }
      fetchStats();
    }
  }, [initialStats]);

  const stats = initialStats || clientStats;
  // Tiny or missing numbers ("0 kg collected") hurt trust more than they help,
  // so show a launch note until there's real activity worth counting.
  const showLaunchNote =
    statsUnavailable || (stats !== null && stats.completedPickups < MIN_PICKUPS_TO_SHOW_STATS);

  // Exact numbers, no "+": the unit sits with the number so "646 kg" reads at a glance.
  // The money card only appears once we have a real, non-zero total: "৳0" would hurt more than help.
  const paid = stats?.totalPaidToHouseholds ?? null;
  const statCards = [
    { key: "wasteRecycled", value: stats?.totalWasteRecycled ?? 0, prefix: "", suffix: t("units.kg"), icon: Recycle },
    { key: "pickups", value: stats?.completedPickups ?? 0, prefix: "", suffix: "", icon: Truck },
    ...(paid && paid > 0
      ? [{ key: "paidToHouseholds", value: paid, prefix: "৳", suffix: "", icon: Banknote }]
      : []),
    // Counts ID-verified collectors (the API's verifiedCollectors).
    { key: "partners", value: stats?.verifiedCollectors ?? 0, prefix: "", suffix: "", icon: Users },
  ];
  // Hairline dividers come from a 1px gap over a tinted backdrop, so they work in any grid shape.
  // Four stats: 2x2 on phones, one row on desktop. Three: one column on phones, one row from sm up.
  const gridCols =
    statCards.length === 4 ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-1 sm:grid-cols-3";

  return (
    // One full screen below the 73px sticky nav (svh, so phone toolbars don't cause a scroll), content centred.
    <section
      id="impact"
      className="relative min-h-[calc(100svh-73px)] flex flex-col justify-center overflow-hidden pt-10 pb-[max(2.5rem,11vw)] border-t border-neutral-200 bg-gradient-to-b from-primary-50/70 via-neutral-50 to-neutral-50 scroll-mt-[73px]"
    >
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[820px] max-w-full -translate-x-1/2 rounded-full bg-primary-100/40 blur-3xl" />
      {/* Dhaka street along the bottom (the section's bottom padding scales with it so the pins stay clear of the card). */}
      <DhakaProgressArtwork className="pointer-events-none absolute inset-x-0 bottom-0 h-auto w-full" />
      <PageContainer className="relative px-6 md:px-12 lg:px-16 max-w-6xl mx-auto">
        <div className="text-center mb-8 md:mb-10 lg:mb-12">
          <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white/80 px-3 py-1 text-[12px] font-semibold text-primary-800">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary-500 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-primary-500" />
            </span>
            {t("badge")}
          </span>
          <h2 className={`mb-2 lg:mb-3 ${landingType.sectionTitle}`}>{t("heading.title")}</h2>
          <p className={`max-w-xl mx-auto ${landingType.sectionSubtitle}`}>{t("heading.description")}</p>
        </div>

        {showLaunchNote ? (
          <div className="mx-auto max-w-xl rounded-[24px] border border-neutral-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary-200 bg-primary-50 text-primary-700">
              <Leaf size={28} />
            </div>
            <h3 className={`mb-2 ${landingType.itemTitle}`}>{t("launching.title")}</h3>
            <p className={landingType.itemBody}>{t("launching.body")}</p>
          </div>
        ) : (
          <div className={`grid gap-px overflow-hidden rounded-3xl border border-primary-100 bg-primary-100/70 shadow-[0_12px_40px_-16px_rgba(13,87,71,0.25)] ${gridCols}`}>
            {statCards.map(({ key, value, prefix, suffix, icon: StatIcon }) => (
              <div key={key} className="flex flex-col items-center gap-3 bg-white px-4 py-6 text-center sm:py-8 lg:gap-4 lg:px-6 lg:py-10">
                <div className="flex h-11 w-11 lg:h-12 lg:w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-50 to-primary-100 text-primary-700 ring-1 ring-primary-100">
                  <StatIcon size={22} />
                </div>
                <div>
                  <div className="flex items-baseline justify-center gap-1 whitespace-nowrap font-heading text-[26px] sm:text-[32px] lg:text-[40px] font-bold leading-none tracking-tight tabular-nums text-primary-900">
                    {prefix && <span className="text-primary-700">{prefix}</span>}
                    {stats ? <AnimatedCounter value={value} /> : "-"}
                    {suffix && <span className="text-[16px] sm:text-[18px] lg:text-[22px] font-semibold text-primary-700/70">{suffix}</span>}
                  </div>
                  <p className="mt-2 text-[13px] sm:text-[14px] lg:text-[15px] font-medium text-neutral-600">{t(`stats.${key}`)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </PageContainer>
    </section>
  );
}
