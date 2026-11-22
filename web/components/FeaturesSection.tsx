"use client";

import React from "react";
import Image from "next/image";
import { Camera, Check, ShieldCheck, MapPin, Sparkles, Truck, ChevronLeft } from "lucide-react";
import { PageContainer } from "@/components/PageContainer";
import { useTranslations } from "next-intl";
import { landingType } from "@/components/landingType";

/**
 * "Why Circuvo": the two features as clean rows on the left, one realistic phone on the right
 * showing the real sell flow (photo -> suggested categories + today's rate -> collector on the way).
 * Fills one screen below the 73px sticky nav; phones hide the phone illustration.
 */
export function FeaturesSection({ plasticRate }: { plasticRate: string | null }) {
  const t = useTranslations("features");

  return (
    <section
      id="features"
      className="min-h-[calc(100svh-73px)] flex flex-col justify-center py-6 sm:py-10 lg:py-8 bg-white border-t border-neutral-200 scroll-mt-[73px] overflow-hidden"
    >
      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-6xl mx-auto">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          {/* Left: heading + feature rows */}
          <div>
            <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white px-3 py-1 text-[12px] font-semibold text-primary-800">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary-500" />
              {t("badge")}
            </span>
            <h2 className={landingType.sectionTitle}>
              {t.rich("heading.title", {
                highlight: (chunks) => <span className="text-primary-700">{chunks}</span>,
              })}
            </h2>
            <p className={`mt-3 max-w-lg max-sm:hidden lg:[@media(max-height:700px)]:hidden ${landingType.sectionSubtitle}`}>
              {t("heading.description")}
            </p>

            <div className="mt-6 divide-y divide-neutral-200 lg:mt-8 lg:[@media(max-height:700px)]:mt-5">
              <FeatureRow
                icon={<Camera size={20} />}
                title={t("vision.title")}
                description={t("vision.description")}
                points={[t("vision.list.identify"), t("vision.list.estimate"), t("vision.list.prepare")]}
              />
              <FeatureRow
                icon={<ShieldCheck size={20} />}
                title={t("trust.title")}
                description={t("trust.description")}
                points={[t("trust.list.profiles"), t("trust.list.tracking"), t("trust.list.payments")]}
              />
            </div>
          </div>

          {/* Right: one phone showing the real flow */}
          <div className="relative hidden lg:flex justify-center">
            <div aria-hidden className="absolute inset-0 m-auto h-[85%] w-[85%] rounded-full bg-gradient-to-br from-primary-100/70 via-primary-50 to-transparent blur-2xl" />
            <PhoneMockup plasticRate={plasticRate} />
          </div>
        </div>
      </PageContainer>
    </section>
  );
}

function FeatureRow({
  icon,
  title,
  description,
  points,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  points: string[];
}) {
  return (
    <div className="flex gap-4 py-5 first:pt-0 last:pb-0 lg:[@media(max-height:700px)]:py-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 ring-1 ring-primary-100">
        {icon}
      </span>
      <div className="min-w-0">
        <h3 className={landingType.itemTitle}>{title}</h3>
        <p className={`mt-1.5 max-sm:hidden lg:[@media(max-height:700px)]:hidden ${landingType.itemBody}`}>{description}</p>
        <ul className="mt-2.5 grid gap-1.5">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2 text-[14px] text-neutral-700">
              <Check size={16} strokeWidth={2.5} className="mt-0.5 shrink-0 text-primary-600" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PhoneMockup({ plasticRate }: { plasticRate: string | null }) {
  const t = useTranslations("features");
  return (
    <div
      aria-hidden
      className="relative h-[min(540px,calc(100svh-150px))] aspect-[9/18.5] rounded-[44px] bg-[#1C2226] p-[9px] shadow-[0_40px_80px_-30px_rgba(7,59,46,0.5),inset_0_0_0_1px_rgba(255,255,255,0.06)]"
    >
      <div className="relative flex h-full flex-col overflow-hidden rounded-[36px] bg-[#F6F8F7]">
        {/* status bar */}
        <div className="relative flex h-9 shrink-0 items-end justify-between px-6 pb-1 text-[11px] font-semibold text-neutral-900">
          <span>9:41</span>
          <span className="absolute left-1/2 top-2 h-[18px] w-[76px] -translate-x-1/2 rounded-full bg-[#1C2226]" />
          <span className="flex items-center gap-1.5">
            <svg width="15" height="10" viewBox="0 0 15 10" className="fill-neutral-900">
              <rect x="0" y="7" width="3" height="3" rx="0.6" /><rect x="4" y="5" width="3" height="5" rx="0.6" />
              <rect x="8" y="2.5" width="3" height="7.5" rx="0.6" /><rect x="12" y="0" width="3" height="10" rx="0.6" />
            </svg>
            <svg width="22" height="11" viewBox="0 0 22 11" fill="none">
              <rect x="0.5" y="0.5" width="18" height="10" rx="3" className="stroke-neutral-900" strokeOpacity="0.4" />
              <rect x="2" y="2" width="13" height="7" rx="1.6" className="fill-neutral-900" />
              <rect x="20" y="3.5" width="1.6" height="4" rx="0.8" className="fill-neutral-900" fillOpacity="0.4" />
            </svg>
          </span>
        </div>

        {/* app bar */}
        <div className="flex shrink-0 items-center gap-1.5 px-4 pb-2 pt-2.5">
          <ChevronLeft size={18} className="text-neutral-400" />
          <span className="text-[15px] font-semibold tracking-tight text-neutral-900">{t("phone.title")}</span>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden px-3">
          {/* photo + AI suggestion */}
          <div className="rounded-2xl bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.06)] ring-1 ring-black/[0.04]">
            <div className="flex items-center gap-3">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#EEF3F7]">
                <Image src="/images/plastic-bottle.png" alt="" fill sizes="56px" className="object-contain p-1.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                  <Sparkles size={11} className="text-primary-600" />
                  {t("phone.suggested")}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className="rounded-md bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-800">{t("phone.chipPlastic")}</span>
                  <span className="rounded-md bg-primary-50 px-2 py-0.5 text-[11px] font-semibold text-primary-800">{t("phone.chipBottle")}</span>
                </div>
              </div>
            </div>
            {plasticRate && (
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 text-[11.5px]">
                <span className="min-w-0 truncate whitespace-nowrap text-neutral-500">{t("mockup.estimatedValue")}</span>
                <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums text-neutral-900">{plasticRate}</span>
              </div>
            )}
          </div>

          {/* collector on the way */}
          <div className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(16,24,40,0.06)] ring-1 ring-black/[0.04]">
            <div className="relative h-[84px] [@media(max-height:700px)]:h-[66px] [@media(max-height:620px)]:hidden bg-[#E9EFEC]">
              {/* city blocks + streets */}
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 200 84" preserveAspectRatio="xMidYMid slice">
                <g fill="#DDE6E1">
                  <rect x="6" y="6" width="44" height="26" rx="4" /><rect x="58" y="6" width="58" height="26" rx="4" />
                  <rect x="124" y="6" width="70" height="26" rx="4" /><rect x="6" y="42" width="70" height="36" rx="4" />
                  <rect x="84" y="42" width="44" height="36" rx="4" /><rect x="136" y="42" width="58" height="36" rx="4" />
                </g>
                <path d="M30 60 L 80 37 L 132 37 L 160 18" fill="none" stroke="#147D64" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="absolute left-[13%] top-[62%] -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full bg-primary-700 text-white ring-[3px] ring-white">
                <Truck size={11} />
              </span>
              <span className="absolute left-[80%] top-[21%] -translate-x-1/2 -translate-y-1/2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-primary-700 shadow">
                <MapPin size={12} fill="currentColor" />
              </span>
            </div>
            <div className="flex items-center gap-2.5 p-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-100 text-[12px] font-bold text-primary-800">
                {t("mockup2.collectorInitial")}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 text-[12.5px] font-semibold text-neutral-900">
                  <span className="truncate">{t("mockup2.collectorName")}</span>
                  <ShieldCheck size={12} className="shrink-0 text-primary-700" />
                </div>
                <div className="truncate text-[11px] text-neutral-500">{t("phone.onTheWay")}</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 border-t border-neutral-100 px-3 py-2 text-[11.5px] font-medium text-primary-800">
              <span className="h-1.5 w-1.5 rounded-full bg-primary-500" />
              {t("mockup2.arriving")}
            </div>
          </div>
        </div>

        {/* primary action, pinned above the home indicator like a real app screen */}
        <div className="shrink-0 px-3 pb-6 pt-3 [@media(max-height:700px)]:pb-5 [@media(max-height:700px)]:pt-2">
          <div className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary-700 text-[13px] font-semibold text-white shadow-sm">
            <MapPin size={14} />
            {t("phone.cta")}
          </div>
        </div>

        {/* home indicator */}
        <span className="absolute bottom-2 left-1/2 h-1 w-24 -translate-x-1/2 rounded-full bg-neutral-900/80" />
      </div>
    </div>
  );
}
