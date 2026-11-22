import type { ComponentType } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { PageContainer } from "@/components/PageContainer";
import { landingType } from "@/components/landingType";
import { BoxBuddy, BottleBuddy, TinBuddy } from "@/components/illustrations/ScrapCharacters";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";

/**
 * "What your scrap becomes": the hero's three characters come back, each speaking one short, true line
 * about why recycling it matters. Desktop: the character stands on a soft band and speaks from a speech
 * bubble beside it; its name and what it becomes sit below. Phones and tablets: compact rows (character
 * beside the text) so all three fit one screen. General facts about the materials, not claims about
 * Circuvo's own impact.
 */
type Svg = ComponentType<{ className?: string }>;

// `picked`: when a hero character links here (#becomes-<key>), its card gets a green ring. Written out in
// full so Tailwind sees each class.
const ITEMS: { key: "bottle" | "box" | "tin"; Buddy: Svg; art: string; picked: string }[] = [
  {
    key: "bottle",
    Buddy: BottleBuddy,
    art: "h-[66px] sm:h-[110px] lg:h-[132px]",
    picked: "[#becomes-bottle:target~ul_&]:ring-2 [#becomes-bottle:target~ul_&]:ring-primary-500",
  },
  {
    key: "box",
    Buddy: BoxBuddy,
    art: "h-[56px] sm:h-[94px] lg:h-[112px]",
    picked: "[#becomes-box:target~ul_&]:ring-2 [#becomes-box:target~ul_&]:ring-primary-500",
  },
  {
    key: "tin",
    Buddy: TinBuddy,
    art: "h-[50px] sm:h-[86px] lg:h-[100px]",
    picked: "[#becomes-tin:target~ul_&]:ring-2 [#becomes-tin:target~ul_&]:ring-primary-500",
  },
];

type StickerCategory = Parameters<typeof MaterialCategorySticker>[0]["category"];

/** `alsoCollected`: the other things on the live price list (built by the homepage from the same data). */
export function ScrapBecomesSection({ alsoCollected = [] }: { alsoCollected?: { category: string; name: string }[] }) {
  const t = useTranslations("home.becomes");

  return (
    <section
      id="why-it-matters"
      className="relative min-h-[calc(100svh-73px)] flex flex-col justify-center py-4 sm:py-10 lg:py-8 bg-gradient-to-b from-primary-50/50 to-white border-b border-neutral-200 scroll-mt-[73px]"
    >
      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-6xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-3 sm:mb-8 lg:[@media(max-height:720px)]:mb-5">
          <span className="max-sm:hidden mb-3 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white px-3 py-1 text-[12px] font-semibold text-primary-800">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary-500" />
            {t("badge")}
          </span>
          <h2 className={landingType.sectionTitle}>{t("title")}</h2>
          <p className={`max-sm:hidden mt-2 sm:mt-3 text-pretty ${landingType.sectionSubtitle}`}>{t("subtitle")}</p>
        </div>

        {/* Link targets for the hero characters: at the section top (so the whole section shows), and
            siblings of the list so the matching card can light up. */}
        {ITEMS.map(({ key }) => (
          <span key={key} id={`becomes-${key}`} aria-hidden className="absolute left-0 top-0 scroll-mt-[73px]" />
        ))}
        <ul className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-3 lg:gap-6">
          {ITEMS.map(({ key, Buddy, art, picked }) => {
            const quote = <>&ldquo;{t(`items.${key}.quote`)}&rdquo;</>;
            return (
              <li
                key={key}
                className={`${picked} flex items-center gap-3 rounded-3xl bg-white p-3 ring-1 ring-primary-100 shadow-[0_14px_34px_-20px_rgba(13,87,71,0.35)] transition-shadow sm:gap-5 sm:p-5 lg:flex-col lg:items-stretch lg:gap-4`}
              >
                {/* Desktop: the character on a soft band, speaking from a bubble beside it.
                    Phones/tablets: the character alone on a circle. */}
                <div className="relative flex w-[64px] shrink-0 items-end justify-center sm:w-[118px] lg:w-auto lg:min-h-[156px] lg:items-center lg:justify-start lg:gap-3 lg:rounded-2xl lg:bg-gradient-to-br lg:from-primary-50 lg:via-primary-50/50 lg:to-white lg:p-4 lg:[@media(max-height:720px)]:min-h-[140px]">
                  <div aria-hidden className="absolute bottom-0 left-1/2 h-[58px] w-[58px] -translate-x-1/2 rounded-full bg-primary-50 sm:h-[100px] sm:w-[100px] lg:hidden" />
                  <Buddy className={`relative w-auto shrink-0 self-end ${art}`} />
                  <p className="relative flex-1 rounded-2xl bg-white px-3.5 py-2.5 text-[13.5px] font-medium leading-snug text-neutral-800 shadow-[0_8px_20px_-12px_rgba(13,87,71,0.35)] ring-1 ring-primary-100 max-lg:hidden">
                    {/* tail pointing back at the character */}
                    <span aria-hidden className="absolute -left-[6px] top-1/2 h-3 w-3 -translate-y-1/2 rotate-45 border-b border-l border-primary-100 bg-white" />
                    {quote}
                  </p>
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className={landingType.itemTitle}>{t(`items.${key}.name`)}</h3>
                  {/* phones/tablets: the line sits under the name */}
                  <p className="mt-1.5 rounded-2xl rounded-tl-md bg-primary-50 px-3 py-2 text-[13px] font-medium leading-snug text-neutral-800 sm:mt-2 sm:px-3.5 sm:py-2.5 sm:text-[14px] lg:hidden">
                    {quote}
                  </p>
                  <p className="mt-1.5 text-[13px] font-semibold leading-tight text-primary-700 sm:mt-2.5 sm:text-[13.5px] lg:mt-1">
                    <span className="sr-only">{t("becomesLabel")}: </span>
                    <span aria-hidden>→ </span>
                    {t(`items.${key}.becomes`)}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        {/* The three characters are examples, not the whole list. Desktop/tablet: label, chips, link.
            Phones: one compact sentence so the section still fits one screen. */}
        {alsoCollected.length > 0 && (
          <p className="mt-2.5 text-center text-[12.5px] leading-snug text-neutral-700 sm:hidden">
            <span className="font-semibold text-neutral-600">{t("alsoLabel")}: </span>
            {alsoCollected.map((x) => x.name).join(", ")}.{" "}
            <Link href="/#pricing" className="whitespace-nowrap font-semibold text-primary-700 hover:underline">
              {t("seeAll")} <span aria-hidden>→</span>
            </Link>
          </p>
        )}
        <div className={`mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 lg:[@media(max-height:720px)]:mt-4 ${alsoCollected.length > 0 ? "max-sm:hidden" : "max-sm:mt-3"}`}>
          {alsoCollected.length > 0 && (
            <>
              <span className="mr-1 text-[13px] font-semibold text-neutral-600">{t("alsoLabel")}</span>
              {alsoCollected.map(({ category, name }) => (
                <span
                  key={`${category}-${name}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white py-1 pl-1 pr-3 text-[13px] font-medium text-neutral-800 ring-1 ring-primary-100"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-50">
                    <MaterialCategorySticker category={category as StickerCategory} className="h-4 w-[18px]" />
                  </span>
                  {name}
                </span>
              ))}
            </>
          )}
          <Link href="/#pricing" className="ml-1 inline-flex items-center gap-1 text-[13px] font-semibold text-primary-700 hover:text-primary-800 hover:underline">
            {t("seeAll")} <span aria-hidden>→</span>
          </Link>
        </div>
      </PageContainer>
    </section>
  );
}
