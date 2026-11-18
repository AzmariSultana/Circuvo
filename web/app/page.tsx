import type { ReactNode } from "react";
import Image from "next/image";
import { Button } from "@/components/Button";
import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { PageContainer } from "@/components/PageContainer";
import {
  Truck,
  ShieldCheck,
  Scale,
  Banknote,
  CheckCircle2,
  Home as HomeIcon,
  Building2,
  Landmark,
} from "lucide-react";
import { HowItWorks } from "@/components/HowItWorks";
import { ScrollAnimation } from "@/components/animations/ScrollAnimation";
import { FeaturesSection } from "@/components/FeaturesSection";
import { ImpactSection } from "@/components/ImpactSection";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { publicEnv } from "@/lib/env";
import { parseLandingStats, type LandingStats } from "@/lib/landingStats";
import { getLocale, getTranslations } from "next-intl/server";
import { groupPrice, groupTiles, sellTiles, tileExamples, tileName, type SellTile } from "@/lib/sellTiles";

export default async function Home() {
  const t = await getTranslations("home");
  const locale = await getLocale();
  const tSell = await getTranslations("sell");
  const bn = locale === "bn";
  // No auto-redirect: a browser can be signed in to several portals at once
  // (household, collector, admin, government), so the landing page always
  // renders and the nav's dashboard link goes to the portal last used.

  let initialStats: LandingStats | null = null;
  try {
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/landing/stats`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      initialStats = parseLandingStats((await res.json()).data);
    }
  } catch {
    // Ignore fetch errors, will fallback on client or DEFAULT_STATS
  }

  // Same list, names and prices as the sell page and household home (lib/sellTiles), one card per material group.
  let marketPrices: SellTile[] = [];
  try {
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/catalog`, { next: { revalidate: 300 } });
    if (res.ok) marketPrices = sellTiles((await res.json()).data);
  } catch {
    // Section hides itself when prices are unavailable.
  }
  // "Rates last updated …" = the most recent change to any shown price (absent on older API builds).
  const lastPriceUpdate = marketPrices.reduce<number>((latest, p) => {
    const ms = p.updatedAt ? Date.parse(p.updatedAt) : NaN;
    return Number.isFinite(ms) && ms > latest ? ms : latest;
  }, 0);
  const pricesUpdatedLabel = lastPriceUpdate
    ? new Intl.DateTimeFormat(locale === "bn" ? "bn-BD" : "en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Dhaka",
      }).format(lastPriceUpdate)
    : null;
  // The hero and Vision AI mockups show the real bottle rate (PET when that kind is on sale), so they match the grid.
  const plastic = marketPrices.find((p) => p.key === "PLASTIC_PET") ?? marketPrices.find((p) => p.key === "PLASTIC");
  const plasticLabel = plastic ? tileName(plastic, (c) => tSell(`items.${c}`), bn) : null;
  const plasticRate = plastic
    ? t("marketRates.rate", { min: plastic.pricePerKgMin, max: plastic.pricePerKgMax })
    : null;

  return (
    <>
      <SiteNavBar />
      <main className="flex flex-col">
        {/* HERO SECTION */}
        {/* Fills exactly one screen below the 73px sticky nav (svh, so phone toolbars don't cause a scroll).
            The text keeps its size; the mascot visual shrinks or grows to use whatever height is left. */}
        <section id="home" className="relative bg-primary-50/40 min-h-[calc(100svh-73px)] flex flex-col overflow-hidden border-b border-neutral-200">
          <ScrollAnimation type="fade-up" triggerOnMount={true} className="flex flex-1 flex-col">
            <PageContainer className="relative z-10 flex flex-1 flex-col lg:grid lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:items-center px-6 md:px-12 lg:px-16 py-6 md:py-10 lg:py-8 max-w-7xl mx-auto">
              <div className="flex flex-col max-w-[600px]">
              {/* Pill Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-neutral-800 text-body-sm font-semibold mb-3 md:mb-4 w-fit max-w-full border border-neutral-200 shadow-sm">
                <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-primary-500" aria-hidden />
                <span className="truncate">{t("hero.badge")}</span>
              </div>

              {/* Headline */}
              <h1 className="font-heading text-[28px] md:text-4xl lg:text-5xl lg:max-xl:text-4xl font-extrabold text-neutral-900 mb-3 md:mb-5 tracking-tight leading-[1.1] max-w-[600px] text-balance">
                {t.rich("hero.headline", {
                  highlight: (chunks) => (
                    <span className="text-primary-700 relative inline-block sm:whitespace-nowrap">{chunks}</span>
                  ),
                  // Optional <line> in the copy starts its own line from small screens up, so the break lands between phrases.
                  line: (chunks) => <span className="sm:block">{chunks}</span>,
                })}
              </h1>

              {/* Description */}
              <p className="font-body text-[15px] md:text-lg font-medium text-neutral-600 mb-5 md:mb-8 leading-relaxed max-w-[520px] text-pretty">
                {t("hero.description")}
              </p>

              {/* CTA Buttons: side by side even on phones, to save height */}
              <div className="flex flex-row gap-2.5 sm:gap-3 mb-4 md:mb-6">
                <Button size="lg" href="/signup?role=USER" className="flex-1 sm:flex-none whitespace-nowrap bg-primary-600 hover:bg-primary-700 text-white min-w-0 rounded-[12px] !px-3 sm:!px-8 h-12 md:h-[52px] !text-[14px] sm:!text-[15px] font-semibold transition-colors border-none shadow-sm">
                  {t("hero.ctaPrimary")}
                </Button>
                <Button size="lg" variant="secondary" href="/#how-it-works" className="flex-1 sm:flex-none whitespace-nowrap min-w-0 rounded-[12px] !px-3 sm:!px-8 h-12 md:h-[52px] border border-primary-600/30 text-primary-700 !text-[14px] sm:!text-[15px] font-semibold transition-colors bg-white hover:bg-primary-50 shadow-none">
                  {t("hero.ctaSecondary")}
                </Button>
              </div>

              {/* Trust Badges below CTA */}
              <div className="flex flex-wrap lg:flex-nowrap items-center gap-x-3 md:gap-x-6 lg:max-xl:gap-x-4 gap-y-2 md:gap-y-3 pt-4 md:pt-6 border-t border-neutral-200">
                {([
                  { key: "verifiedCollectors", icon: ShieldCheck },
                  { key: "weighedAtDoor", icon: Scale },
                  { key: "paidYourWay", icon: Banknote },
                ] as const).map(({ key, icon: TrustIcon }, i) => (
                  <div key={key} className="flex items-center gap-2">
                    {/* 1024–1279px: the column is too narrow for icons on one line, so a dot separates the badges instead */}
                    {i > 0 && <span aria-hidden className="hidden lg:max-xl:inline text-primary-600 font-bold -ml-2">·</span>}
                    <div className="w-7 h-7 md:w-8 md:h-8 lg:max-xl:hidden shrink-0 rounded-full bg-primary-50 flex items-center justify-center">
                      <TrustIcon className="text-primary-700" size={15} />
                    </div>
                    <span className="whitespace-nowrap text-[13px] md:text-body-sm lg:max-xl:text-[13px] font-medium text-neutral-700">{t(`hero.trust.${key}`)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Hero visual: mascot on one soft circle, three cards in the empty corners around it.
                Cards are positioned against this box (not the mascot) so they never cover the bin. */}
            {/* Phones/tablets: takes the height left under the text (flex-1). Desktop: sized from the screen height. */}
            <div className="relative mx-auto mt-3 lg:mt-0 w-full max-w-[560px] flex-1 min-h-[140px] max-h-[460px] lg:flex-none lg:max-h-none lg:h-[min(520px,calc(100svh-137px))]">
              <div aria-hidden className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-full max-h-[460px] aspect-square rounded-full bg-gradient-to-br from-primary-100/80 via-primary-50/70 to-white/0" />

              <div className="group absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[96%] max-h-[440px] aspect-square">
                <Image
                  src="/images/circuvo-bin.png"
                  alt={t("hero.mascotAlt")}
                  fill
                  className="object-contain transition-transform duration-700 group-hover:scale-[1.02]"
                  priority
                  sizes="(max-width: 640px) 300px, 440px"
                />
              </div>

              {/* Pickup confirmed: top right, beside the lid */}
              <HeroCard
                className="hidden sm:flex top-[9%] right-[2%]"
                icon={<CheckCircle2 size={18} />}
                label={t("hero.floatingConfirmed.label")}
                value={t("hero.floatingConfirmed.value")}
              />

              {/* Today's PET price: left, below the waving hand (hidden if prices didn't load) */}
              {plasticRate && (
                <HeroCard
                  className="hidden sm:flex top-[50%] left-0"
                  icon={
                    <span className="relative block h-8 w-8">
                      <Image src="/images/plastic-bottle.png" alt={t("hero.floatingBottle.alt")} fill className="object-contain" sizes="32px" />
                    </span>
                  }
                  label={plasticLabel ?? ""}
                  value={plasticRate}
                />
              )}

              {/* You earned: bottom right, beside the feet (also shown on phones) */}
              <HeroCard
                className="flex max-sm:[@media(max-height:740px)]:hidden bottom-0 right-0 sm:bottom-[13%] sm:right-[3%]"
                icon={<span className="text-[17px] font-bold leading-none">৳</span>}
                label={t("hero.floatingEarned.label")}
                value={t("hero.floatingEarned.value")}
              />
            </div>
          </PageContainer>
        </ScrollAnimation>
      </section>
      {/* HOW IT WORKS */}
        <HowItWorks />

        {/* INDICATIVE SCRAP CATEGORIES & MARKET RATES (hidden when prices can't load).
            One screen below the 73px sticky nav on every size (content centred); phones get a compact 2-column grid. */}
        {marketPrices.length > 0 && (
        <section id="pricing" className="min-h-[calc(100svh-73px)] flex flex-col justify-center py-3 sm:py-12 lg:py-6 lg:[@media(max-height:700px)]:py-3 bg-gradient-to-b from-white to-primary-50/50 border-b border-neutral-200 scroll-mt-[73px]">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-3 sm:mb-8 lg:mb-6">
              <SectionBadge className="max-sm:hidden">{t("marketRates.badge")}</SectionBadge>
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-neutral-900 mb-2">
                {t("marketRates.title")}
              </h2>
              <p className="max-sm:hidden text-neutral-600 text-[15px] lg:[@media(max-height:700px)]:hidden">
                {t("marketRates.subtitle")}
              </p>
              {pricesUpdatedLabel && (
                <p className="mt-1 sm:mt-2 text-[12px] sm:text-[13px] font-medium text-neutral-500">
                  {t("marketRates.updated", { date: pricesUpdatedLabel })}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4 lg:gap-3">
              {groupTiles(marketPrices).map(({ category, tiles }) => {
                const many = tiles.length > 1;
                const range = groupPrice(tiles)!;
                return (
                <div
                  key={category}
                  className="group flex flex-col rounded-2xl border border-neutral-200/80 bg-white p-2.5 sm:p-5 lg:p-4 shadow-[0_2px_10px_-4px_rgba(13,87,71,0.08)] transition-all hover:-translate-y-0.5 hover:border-primary-200 hover:shadow-[0_12px_28px_-12px_rgba(13,87,71,0.25)]"
                >
                  <div className="flex items-start gap-3 sm:gap-4 max-sm:flex-col max-sm:gap-1.5">
                    <div className="flex h-9 w-9 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-lg sm:rounded-xl bg-gradient-to-br from-primary-50 to-primary-100/70 ring-1 ring-primary-100">
                      <MaterialCategorySticker category={category as Parameters<typeof MaterialCategorySticker>[0]["category"]} className="h-6 w-7 sm:h-10 sm:w-11" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-heading text-[13.5px] sm:text-[16px] font-bold text-neutral-900 leading-snug">
                        {many ? tSell(`groups.${category}`) : tileName(tiles[0], (c) => tSell(`items.${c}`), bn)}
                      </h3>
                      <p className="max-sm:hidden text-[13px] text-neutral-600 mt-1">
                        {many ? tiles.map((x) => tileName(x, (c) => tSell(`items.${c}`), bn)).join(", ") : tileExamples(tiles[0], bn)}
                      </p>
                    </div>
                  </div>
                  {/* Price pinned to the bottom (mt-auto) above a hairline, so every card in a row lines up. */}
                  <div className="mt-auto pt-2 sm:pt-4">
                    <div className="flex items-baseline gap-0.5 whitespace-nowrap border-t border-neutral-100 pt-1.5 sm:pt-3">
                      <span className="text-[15px] sm:text-[17px] font-semibold tabular-nums text-primary-800">
                        {t("marketRates.range", { min: range.min, max: range.max })}
                      </span>
                      <span className="text-[13px] sm:text-[14px] font-medium text-primary-800/60">{t("marketRates.perKg")}</span>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>

            <div className="mt-3 sm:mt-6 lg:mt-5 flex flex-col items-center gap-3">
              <p className="text-center text-[12px] sm:text-[13px] text-neutral-500">
                {t("marketRates.footnote")}
              </p>
            </div>
          </PageContainer>
        </section>
        )}

        {/* FOUR STAKEHOLDER ECOSYSTEM CARDS */}
        <section className="py-16 md:py-20 bg-neutral-50 border-b border-neutral-200">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <SectionBadge>{t("ecosystem.badge")}</SectionBadge>
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-neutral-900 mb-3">
                {t("ecosystem.title")}
              </h2>
              <p className="text-neutral-600 text-[15px]">
                {t("ecosystem.subtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {([
                { key: "household", icon: HomeIcon, ctaHref: "/signup?role=USER" },
                { key: "collector", icon: Truck, ctaHref: "/signup?role=COLLECTOR" },
                { key: "dealer", icon: Building2, ctaHref: "/signup?role=DEALER" },
                { key: "government", icon: Landmark, ctaHref: "/login" },
              ] as const).map((card, idx) => {
                const IconComp = card.icon;
                const isPrimaryHighlight = idx === 0;
                return (
                  <div
                    key={card.key}
                    className={
                      isPrimaryHighlight
                        ? "rounded-3xl border border-[#BFE4D2] bg-gradient-to-br from-[#E4F4EC] via-[#EEF9F3] to-white p-6 flex flex-col justify-between shadow-[0_8px_24px_-6px_rgba(20,125,100,0.1)]"
                        : "rounded-3xl border border-[#DFECE5] bg-gradient-to-b from-white via-white to-[#F4FAF7] p-6 flex flex-col justify-between shadow-sm"
                    }
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <div className="w-12 h-12 rounded-2xl bg-white text-primary-700 border border-[#D4ECE0] shadow-sm flex items-center justify-center">
                          <IconComp size={22} />
                        </div>
                        <span className="rounded-full bg-white/90 border border-[#D4ECE0] px-3 py-1 text-[11px] font-bold text-primary-800">
                          {t(`ecosystem.cards.${card.key}.badge`)}
                        </span>
                      </div>
                      <h3 className="font-heading text-[18px] font-bold text-neutral-900 mb-3">
                        {t(`ecosystem.cards.${card.key}.title`)}
                      </h3>
                      <ul className="space-y-2 mb-6">
                        {(["p1", "p2", "p3", "p4"] as const).map((ptKey) => (
                          <li key={ptKey} className="flex items-start gap-2 text-[13px] text-neutral-600">
                            <CheckCircle2 size={15} className="text-primary-600 shrink-0 mt-1" />
                            <span>{t(`ecosystem.cards.${card.key}.points.${ptKey}`)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Button
                      href={card.ctaHref}
                      variant="secondary"
                      className="w-full justify-center rounded-xl border border-primary-600/30 bg-white text-primary-700 hover:bg-primary-50 text-[14px] font-semibold"
                    >
                      {t(`ecosystem.cards.${card.key}.cta`)}
                    </Button>
                  </div>
                );
              })}
            </div>
          </PageContainer>
        </section>

        <FeaturesSection plasticRate={plasticRate} />

        {/* IMPACT STATISTICS */}
        <ImpactSection initialStats={initialStats} />
        {/* The SDG / circular-economy section lives on /about: it speaks to partners, not households deciding to sell. */}
      </main>

      {/* FINAL CTA SECTION */}
      <section className="py-16 md:py-20 lg:py-24 bg-neutral-50 border-t border-neutral-200 relative overflow-hidden flex flex-col justify-center">
        <PageContainer className="px-6 md:px-12 lg:px-16 max-w-4xl mx-auto text-center relative z-10">
          <ScrollAnimation type="fade-up">
            <h2 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-neutral-900 mb-3 tracking-tight leading-tight">{t("finalCta.heading")}</h2>
            <p className="font-body text-[15px] md:text-base text-neutral-600 max-w-lg mx-auto mb-8 leading-relaxed">
              {t("finalCta.description")}
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Button href="/signup" className="bg-primary-700 hover:bg-primary-800 text-white rounded-full px-8 h-[52px]">
                {t("finalCta.cta")}
              </Button>
            </div>
          </ScrollAnimation>
        </PageContainer>
      </section>

      <SiteFooter />
    </>
  );
}

/** One style for every floating hero card, so they always match: icon circle, small grey label, bold value. */
function HeroCard({
  icon,
  label,
  value,
  className,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={`absolute z-20 items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 shadow-md ${className ?? ""}`}>
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700">{icon}</div>
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold leading-none text-neutral-500">{label}</span>
        <span className="whitespace-nowrap text-[15px] font-bold leading-none tabular-nums text-neutral-900">{value}</span>
      </div>
    </div>
  );
}

/** Small pill above a section heading; same look as the stats section's "Live numbers" badge (without the pulse). */
function SectionBadge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`mb-3 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white/80 px-3 py-1 text-[12px] font-semibold text-primary-800 ${className}`}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary-500" />
      {children}
    </span>
  );
}
