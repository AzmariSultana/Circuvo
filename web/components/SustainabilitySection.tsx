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
import { landingType } from "@/components/landingType";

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
              <h3 className={landingType.sectionTitle}>
                {t("circularEconomy.title")}
              </h3>
            </div>

            {/* Five equal steps on one line (a column on phones): same tile size and alignment, the last one filled
                to show where the loop ends; each has a one-line label and a short caption. */}
            <ol className="flex flex-col items-center gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-2 max-w-5xl mx-auto">
              {([
                { key: "waste", icon: Trash2 },
                { key: "collection", icon: Truck },
                { key: "processing", icon: Factory },
                { key: "recovery", icon: Recycle },
                { key: "resourcesReenter", icon: Leaf },
              ] as const).map(({ key, icon: StepIcon }, i, all) => {
                const last = i === all.length - 1;
                return (
                  <React.Fragment key={key}>
                    <li className="flex w-full max-w-[220px] flex-col items-center text-center lg:max-w-[150px]">
                      <span
                        className={
                          last
                            ? "mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-[0_8px_18px_-8px_rgba(20,125,100,0.7)]"
                            : "mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-primary-700 ring-1 ring-primary-100 shadow-sm"
                        }
                      >
                        <StepIcon size={24} />
                      </span>
                      <span className={`text-[15px] font-bold leading-snug ${last ? "text-primary-700" : "text-neutral-900"}`}>
                        {t(`circularEconomy.steps.${key}`)}
                      </span>
                      <span className="mt-1 text-[13px] leading-snug text-neutral-600">{t(`circularEconomy.captions.${key}`)}</span>
                    </li>
                    {!last && (
                      <li aria-hidden className="text-primary-600/50 lg:mt-4">
                        <ArrowRight className="hidden lg:block" />
                        <ArrowDown className="lg:hidden" />
                      </li>
                    )}
                  </React.Fragment>
                );
              })}
            </ol>

            <p className={`text-center mt-8 max-w-2xl mx-auto border-t border-[#CBEAD9]/70 pt-5 ${landingType.sectionSubtitle}`}>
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
          <h3 className={`mb-2 ${landingType.sectionTitle}`}>
            {t("sdgs.title")}
          </h3>
          <p className={`max-sm:hidden lg:[@media(max-height:700px)]:hidden ${landingType.sectionSubtitle}`}>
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
              <h4 className={`max-sm:!text-[13.5px] ${landingType.itemTitle}`}>
                {t(`sdgs.${key}.title`)}
              </h4>
              <p className={`max-sm:hidden ${landingType.itemBody}`}>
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
