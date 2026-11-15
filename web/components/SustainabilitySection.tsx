"use client";

import React from "react";
import {
  Trash2,
  Truck,
  Factory,
  Recycle,
  Leaf,
  ArrowRight,
  ArrowDown,
  Building2,
  Droplets,
  Handshake,
  TrendingUp,
} from "lucide-react";
import { ScrollAnimation } from "@/components/animations/ScrollAnimation";
import { PageContainer } from "@/components/PageContainer";
import { useLocale, useTranslations } from "next-intl";

export function SustainabilitySection() {
  const t = useTranslations("about");
  const nf = new Intl.NumberFormat(useLocale() === "bn" ? "bn-BD" : "en");

  // One matching white tile per goal; the official SDG colour only marks the number square and icon.
  const sdgCards = [
    { key: "sdg8", n: 8, color: "#A21942", icon: TrendingUp },
    { key: "sdg11", n: 11, color: "#FD9D24", icon: Building2 },
    { key: "sdg12", n: 12, color: "#BF8B2E", icon: Recycle },
    { key: "sdg13", n: 13, color: "#3F7E44", icon: Leaf },
    { key: "sdg14", n: 14, color: "#0A97D9", icon: Droplets },
    { key: "sdg17", n: 17, color: "#19486A", icon: Handshake },
  ] as const;

  return (
    <>
    <section className="py-16 md:py-20 bg-white relative overflow-hidden">
      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto relative z-10">
        {/* Part 1: Circular Economy Flow */}
        <ScrollAnimation type="fade-up">
          <div className="rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#F4FBF7] to-[#E2F5EC] p-6 sm:p-8 md:p-10 shadow-sm">
            <div className="text-center max-w-2xl mx-auto mb-8">
              <SoftBadge>{t("circularEconomy.badge")}</SoftBadge>
              <h3 className="font-heading text-2xl md:text-3xl font-bold text-[#152822]">
                {t("circularEconomy.title")}
              </h3>
            </div>

            <div className="flex flex-col lg:flex-row items-center justify-between gap-4 lg:gap-2 max-w-5xl mx-auto">
              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-[#CBEAD9] flex items-center justify-center text-[#147D64] mb-3 relative z-10">
                  <Trash2 size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#152822]">{t("circularEconomy.steps.waste")}</span>
              </div>

              <ArrowRight className="hidden lg:block text-[#147D64]/50 shrink-0" />
              <ArrowDown className="block lg:hidden text-[#147D64]/50 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-[#CBEAD9] flex items-center justify-center text-[#147D64] mb-3 relative z-10">
                  <Truck size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#152822]">{t("circularEconomy.steps.collection")}</span>
              </div>

              <ArrowRight className="hidden lg:block text-[#147D64]/50 shrink-0" />
              <ArrowDown className="block lg:hidden text-[#147D64]/50 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-[#CBEAD9] flex items-center justify-center text-[#147D64] mb-3 relative z-10">
                  <Factory size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#152822]">{t("circularEconomy.steps.processing")}</span>
              </div>

              <ArrowRight className="hidden lg:block text-[#147D64]/50 shrink-0" />
              <ArrowDown className="block lg:hidden text-[#147D64]/50 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-[#CBEAD9] flex items-center justify-center text-[#147D64] mb-3 relative z-10">
                  <Recycle size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#152822]">{t("circularEconomy.steps.recovery")}</span>
              </div>

              <ArrowRight className="hidden lg:block text-[#147D64]/50 shrink-0" />
              <ArrowDown className="block lg:hidden text-[#147D64]/50 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-[#147D64] shadow-md border border-[#147D64] flex items-center justify-center text-white mb-3 relative z-10">
                  <Leaf size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#147D64] leading-tight whitespace-pre-line">
                  {t("circularEconomy.steps.resourcesReenter")}
                </span>
              </div>
            </div>

            <p className="text-center text-[#526B62] mt-8 max-w-2xl mx-auto text-[14px] md:text-[15px] border-t border-[#CBEAD9]/70 pt-5">
              {t("circularEconomy.subtitle")}
            </p>
          </div>
        </ScrollAnimation>

      </PageContainer>
    </section>

    {/* Part 2: UN Sustainable Development Goals - exactly one screen below the 73px sticky nav. */}
    <section className="relative min-h-[calc(100svh-73px)] flex flex-col justify-center overflow-hidden py-6 sm:py-10 lg:[@media(max-height:700px)]:py-4 border-t border-neutral-200 bg-gradient-to-b from-primary-50/70 via-neutral-50 to-neutral-50">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-[380px] w-[820px] max-w-full -translate-x-1/2 rounded-full bg-primary-100/40 blur-3xl" />
      <PageContainer className="relative px-6 md:px-12 lg:px-16 max-w-6xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-5 sm:mb-8">
          <SoftBadge>{t("sdgs.badge")}</SoftBadge>
          <h3 className="font-heading text-2xl md:text-3xl font-bold text-[#152822] mb-2">
            {t("sdgs.title")}
          </h3>
          <p className="max-sm:hidden lg:[@media(max-height:700px)]:hidden text-[15px] text-[#526B62]">
            {t("sdgs.subtitle")}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
          {sdgCards.map(({ key, n, color, icon: IconComp }) => (
            <div
              key={key}
              className="group flex flex-col gap-2 sm:gap-3 rounded-2xl border border-neutral-200/80 bg-white p-3 sm:p-5 lg:[@media(max-height:700px)]:p-4 shadow-[0_2px_10px_-4px_rgba(13,87,71,0.08)] transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(13,87,71,0.22)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-xl font-heading text-[18px] sm:text-[22px] font-extrabold text-white shadow-sm"
                  style={{ backgroundColor: color }}
                  aria-label={t(`sdgs.${key}.badge`)}
                >
                  {nf.format(n)}
                </span>
                <span
                  className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full"
                  style={{ backgroundColor: `${color}14`, color }}
                >
                  <IconComp className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
                </span>
              </div>
              <h4 className="font-heading text-[13.5px] sm:text-[16px] font-bold leading-snug text-[#152822]">
                {t(`sdgs.${key}.title`)}
              </h4>
              <p className="max-sm:hidden text-[14px] leading-relaxed text-[#526B62]">
                {t(`sdgs.${key}.description`)}
              </p>
            </div>
          ))}
        </div>
      </PageContainer>
    </section>
    </>
  );
}

function SoftBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-3 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white/80 px-3 py-1 text-[12px] font-semibold text-primary-800">
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary-500" />
      {children}
    </span>
  );
}
