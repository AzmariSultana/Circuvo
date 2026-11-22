"use client";

import { useLocale, useTranslations } from "next-intl";
import { PageContainer } from "@/components/PageContainer";
import { ClipboardList, Users, Handshake, Scale, Banknote, PhoneCall } from "lucide-react";
import { landingType } from "@/components/landingType";
import { getSupportHotline, getSupportHotlineHref } from "@/lib/support";

// The whole process at a glance: five steps in a row joined by a line (a vertical list on phones).
// No carousel, so nothing is hidden and nothing jumps.
const steps = [
  { key: "createRequest", icon: ClipboardList },
  { key: "receiveOffers", icon: Users },
  { key: "chooseOffer", icon: Handshake },
  { key: "collection", icon: Scale },
  { key: "getPaid", icon: Banknote },
] as const;

export function HowItWorks() {
  const t = useTranslations("howItWorks");
  const nf = new Intl.NumberFormat(useLocale() === "bn" ? "bn-BD" : "en");
  const hotline = getSupportHotline();

  return (
    <section
      id="how-it-works"
      className="relative overflow-hidden min-h-[calc(100svh-73px)] flex flex-col justify-center py-5 sm:py-12 bg-gradient-to-b from-[#F4FBF7] via-white to-[#EEF8F2] border-t border-neutral-200 scroll-mt-[73px]"
    >
      {/* background: soft dotted grid fading to the edges + two gentle green glows */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(20,125,100,0.28)_1.2px,transparent_1.7px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_45%,black_30%,transparent)]" />
      <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-[460px] w-[460px] rounded-full bg-primary-200/50 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -right-16 h-[500px] w-[500px] rounded-full bg-primary-200/40 blur-3xl" />
      <PageContainer className="relative px-6 md:px-12 lg:px-16 max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-5 sm:mb-12 lg:mb-16">
          <span className="max-sm:hidden mb-3 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white px-3 py-1 text-[12px] font-semibold text-primary-800">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary-500" />
            {t("badge")}
          </span>
          <h2 className={landingType.sectionTitle}>
            {t("heading.title")}
          </h2>
          <p className={`mt-2 sm:mt-3 text-pretty ${landingType.sectionSubtitle}`}>
            {t("heading.description")}
          </p>
        </div>

        <ol className="relative grid grid-cols-1 gap-3.5 sm:gap-5 lg:grid-cols-5 lg:gap-6">
          {/* connector line through the icon centres (desktop) */}
          <span aria-hidden className="absolute left-[10%] right-[10%] top-7 lg:top-9 hidden h-px bg-gradient-to-r from-primary-200 via-primary-300 to-primary-200 lg:block" />

          {steps.map(({ key, icon: Icon }, i) => (
            <li key={key} className="relative flex gap-4 lg:flex-col lg:items-center lg:gap-0 lg:text-center">
              {/* connector line between icons (phones) */}
              {i < steps.length - 1 && (
                <span aria-hidden className="absolute left-7 top-14 -bottom-3.5 sm:-bottom-5 w-px bg-primary-200 lg:hidden" />
              )}
              <div className="relative z-10 flex h-14 w-14 lg:h-[72px] lg:w-[72px] shrink-0 items-center justify-center rounded-2xl lg:rounded-[22px] bg-white text-primary-700 shadow-[0_6px_20px_-10px_rgba(13,87,71,0.35)] ring-1 ring-primary-100">
                <Icon strokeWidth={1.8} className="h-6 w-6 lg:h-8 lg:w-8" />
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 lg:h-6 lg:min-w-6 items-center justify-center rounded-full bg-primary-700 px-1 text-[11px] lg:text-[12px] font-bold text-white ring-2 ring-white">
                  {nf.format(i + 1)}
                </span>
              </div>
              <div className="min-w-0 pt-1 lg:mt-6 lg:pt-0">
                <h3 className={landingType.itemTitle}>
                  {t(`steps.${key}.title`)}
                </h3>
                <p className={`mt-1 lg:mt-2 ${landingType.itemBody}`}>
                  {t(`steps.${key}.description`)}
                </p>
              </div>
            </li>
          ))}
        </ol>

        {/* People without a smartphone sell through the call center: the helpline books the pickup for them. */}
        <p className="mx-auto mt-5 sm:mt-10 flex w-fit max-w-full items-center gap-2.5 rounded-2xl border border-primary-200 bg-white px-4 py-2.5 text-[14px] sm:text-[15px] font-medium text-neutral-700 shadow-sm text-pretty">
          <PhoneCall aria-hidden className="h-4 w-4 shrink-0 text-primary-700" />
          <span>
            {t.rich("byPhone", {
              phone: hotline,
              link: (chunks) => (
                <a href={getSupportHotlineHref(hotline)} className="font-data font-bold text-primary-700 underline-offset-2 hover:underline">
                  {chunks}
                </a>
              ),
            })}
          </span>
        </p>
      </PageContainer>
    </section>
  );
}
