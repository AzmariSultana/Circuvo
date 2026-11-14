"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, useInView, animate, useMotionValue, useTransform } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { PageContainer } from "@/components/PageContainer";
import { Recycle, Truck, Users, Leaf } from "lucide-react";

interface LandingStats {
  totalWasteRecycled: number;
  completedPickups: number;
  verifiedCollectors: number;
}

const MIN_PICKUPS_TO_SHOW_STATS = 25;

const DEFAULT_STATS: LandingStats = {
  totalWasteRecycled: 0,
  completedPickups: 0,
  verifiedCollectors: 0,
};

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
      const controls = animate(count, value, { 
        duration, 
        ease: "easeOut" 
      });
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
          const json = await res.json();

          setClientStats({
            totalWasteRecycled: typeof json.data?.totalWasteRecycled === 'number' ? json.data.totalWasteRecycled : 0,
            completedPickups: typeof json.data?.completedPickups === 'number' ? json.data.completedPickups : 0,
            verifiedCollectors: typeof json.data?.verifiedCollectors === 'number' ? json.data.verifiedCollectors : 0,
          });
        } catch {
          // Show "-" rather than misleading zeros when the numbers can't load.
          setStatsUnavailable(true);
        }
      }
      fetchStats();
    }
  }, [initialStats]);

  const loadedStats = initialStats || clientStats;
  const stats = loadedStats || DEFAULT_STATS;
  // Tiny or missing numbers ("0 kg collected") hurt trust more than they help,
  // so show a launch note until there's real activity worth counting.
  const showLaunchNote =
    statsUnavailable || (loadedStats !== null && loadedStats.completedPickups < MIN_PICKUPS_TO_SHOW_STATS);

  const statCards = [
    {
      title: t("stats.wasteRecycled"),
      value: stats.totalWasteRecycled,
      icon: <Recycle size={24} className="text-primary-700" />,
      suffix: "+",
    },
    {
      title: t("stats.pickups"),
      value: stats.completedPickups,
      icon: <Truck size={24} className="text-primary-700" />,
      suffix: "+",
    },
    {
      title: t("stats.partners"),
      value: stats.verifiedCollectors,
      icon: <Users size={24} className="text-primary-700" />,
      suffix: "+",
    },
  ];

  return (
    <section id="impact" className="py-16 md:py-20 lg:py-24 flex flex-col justify-center bg-neutral-50 border-t border-neutral-200">
      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
        <div className="text-center mb-10 md:mb-12">
          <h2 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-neutral-900 mb-3 tracking-tight leading-tight">{t("heading.title")}</h2>
          <p className="font-body text-[15px] md:text-base text-neutral-600 max-w-xl mx-auto leading-relaxed">
            {t("heading.description")}
          </p>
        </div>

        {showLaunchNote ? (
          <div className="mx-auto max-w-xl rounded-[24px] border border-neutral-200 bg-white p-8 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-primary-200 bg-primary-50 text-primary-700">
              <Leaf size={28} />
            </div>
            <h3 className="font-heading text-lg font-bold text-neutral-900 mb-2">{t("launching.title")}</h3>
            <p className="font-body text-[15px] text-neutral-600 leading-relaxed">{t("launching.body")}</p>
          </div>
        ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 md:gap-6 lg:gap-8">
          {statCards.map((stat, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="bg-white rounded-[24px] p-8 shadow-sm hover:shadow-md border border-neutral-200 transition-colors group flex flex-col items-center justify-center text-center"
            >
              <div className="flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-neutral-50 text-neutral-700 flex items-center justify-center mb-6 group-hover:text-primary-700 group-hover:bg-primary-50 transition-colors border border-neutral-200 group-hover:border-primary-200 [&>svg]:w-7 [&>svg]:h-7">
                  {stat.icon}
                </div>
                <div className="text-[32px] md:text-[40px] font-bold text-neutral-900 mb-1 flex items-center justify-center tracking-tight leading-none group-hover:text-primary-700 transition-colors">
                  {loadedStats ? <AnimatedCounter value={stat.value} /> : "-"}
                  <span className="text-neutral-600 text-[24px] md:text-[28px] ml-1">{stat.suffix}</span>
                </div>
                <h3 className="font-heading text-[14px] font-bold text-neutral-600 tracking-wide uppercase">{stat.title}</h3>
              </div>
            </motion.div>
          ))}
        </div>
        )}
      </PageContainer>
    </section>
  );
}
