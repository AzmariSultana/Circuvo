import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/Button";
import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { PageContainer } from "@/components/PageContainer";
import {
  Truck,
  ShieldCheck,
  Scale,
  Banknote,
  ArrowRight,
  Building2,
  Landmark,
  ChevronRight,
} from "lucide-react";
import { HowItWorks } from "@/components/HowItWorks";
import { ScrollAnimation } from "@/components/animations/ScrollAnimation";
import { FeaturesSection } from "@/components/FeaturesSection";
import { ImpactSection } from "@/components/ImpactSection";
import { ScrapBecomesSection } from "@/components/ScrapBecomesSection";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { HappyScrapArtwork } from "@/components/illustrations/HappyScrapArtwork";
import { publicEnv } from "@/lib/env";
import { parseLandingStats, type LandingStats } from "@/lib/landingStats";
import { getLocale, getTranslations } from "next-intl/server";
import { groupPrice, groupTiles, sellTiles, tileExamples, tileName, type SellTile } from "@/lib/sellTiles";
import { landingType } from "@/components/landingType";

export default async function Home() {
  const t = await getTranslations("home");
  const locale = await getLocale();
  const tSell = await getTranslations("sell");
  const tCommon = await getTranslations("common");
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

  // "We also collect" under the characters: everything on the live price list the three characters don't
  // already stand for. Metal sub-materials (aluminium, copper, brass...) plus the glass and electronics groups.
  const alsoCollected = groupTiles(marketPrices).flatMap(({ category, tiles }) => {
    if (category === "METAL") {
      return tiles
        .filter((x) => x.key !== x.category)
        .map((x) => ({ category, name: tileName(x, (c) => tSell(`items.${c}`), bn) }));
    }
    if (category === "PAPER" || category === "PLASTIC" || category === "OTHER") return [];
    return [{ category, name: tiles.length > 1 ? tSell(`groups.${category}`) : tileName(tiles[0], (c) => tSell(`items.${c}`), bn) }];
  });

  return (
    <>
      <SiteNavBar />
      <main className="flex flex-col">
        {/* HERO SECTION */}
        {/* Fills exactly one screen below the 73px sticky nav (svh, so phone toolbars don't cause a scroll).
            The text keeps its size; the hero visual shrinks or grows to use whatever height is left. */}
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

            {/* Hero visual: cheerful scrap characters on a Circuvo scale, on one soft circle, with one live strip under
                it: today's real bottle rate from the price list, linking to all prices. No made-up example cards:
                the picture already shows the weighing and the money. The strip is in normal flow under the picture,
                so it sits just below the scale at every size and can never overlap it. */}
            {/* Phones/tablets: takes the height left under the text (flex-1). Desktop: sized from the screen height. */}
            <div className="relative mx-auto mt-3 lg:mt-0 w-full max-w-[560px] flex-1 min-h-[140px] max-h-[460px] lg:flex-none lg:max-h-none lg:h-[min(520px,calc(100svh-137px))] flex flex-col">
              <div className="relative min-h-0 flex-1">
                <div aria-hidden className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-full max-h-[460px] aspect-square rounded-full bg-gradient-to-br from-primary-100/80 via-primary-50/70 to-white/0" />
                <HappyScrapArtwork
                  label={t("hero.visualAlt")}
                  brand={tCommon("circuvo")}
                  links={{
                    bottle: `${t("becomes.items.bottle.name")}: ${t("becomes.title")}`,
                    box: `${t("becomes.items.box.name")}: ${t("becomes.title")}`,
                    tin: `${t("becomes.items.tin.name")}: ${t("becomes.title")}`,
                  }}
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[96%] max-h-[440px] w-auto aspect-square"
                />
              </div>

              {/* Today's rate (hidden if prices didn't load, and on short phones) */}
              {plasticRate && (
                <Link
                  href="/#pricing"
                  className="group relative z-20 mx-auto -mt-3 lg:-mt-6 flex w-fit max-w-full shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full bg-white/90 py-1.5 pl-1.5 pr-3.5 ring-1 ring-primary-900/[0.06] backdrop-blur-md shadow-[0_14px_34px_-14px_rgba(13,87,71,0.4)] transition hover:ring-primary-300 max-sm:[@media(max-height:740px)]:hidden"
                >
                  <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-100 ring-1 ring-sky-200">
                    <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6">
                      <rect x="9" y="1.5" width="6" height="3.5" rx="1" fill="#2F6FB5" />
                      <path d="M10 5h4v2.2c2.2 1.1 3.2 2.7 3.2 4.8v8.2c0 1.2-.9 2.1-2.1 2.1H8.9c-1.2 0-2.1-.9-2.1-2.1V12c0-2.1 1-3.7 3.2-4.8Z" fill="#A9D8F2" />
                      <rect x="6.8" y="12.6" width="10.4" height="4.4" fill="#3E9B6E" />
                      <path d="M9 9.5v2.2M9 18.5v1.2" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
                    </svg>
                  </span>
                  <span className="flex items-center gap-1.5 text-[12px] font-semibold text-primary-700">
                    <span aria-hidden className="relative flex h-2 w-2">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary-500 opacity-60 motion-reduce:hidden" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-primary-500" />
                    </span>
                    {t("hero.liveRate")}
                  </span>
                  <span aria-hidden className="h-4 w-px bg-neutral-200" />
                  <span className="max-sm:hidden text-[13px] font-medium text-neutral-600">{plasticLabel}</span>
                  <span className="text-[14px] font-bold tabular-nums tracking-tight text-neutral-900">{plasticRate}</span>
                  <ArrowRight aria-hidden size={15} className="text-primary-600 transition-transform group-hover:translate-x-0.5" />
                </Link>
              )}
            </div>
          </PageContainer>
        </ScrollAnimation>
      </section>
      {/* HOW IT WORKS */}
        <HowItWorks />

        {/* WHAT YOUR SCRAP BECOMES: the hero's characters return with one true line each about why recycling matters */}
        <ScrapBecomesSection alsoCollected={alsoCollected} />

        {/* INDICATIVE SCRAP CATEGORIES & MARKET RATES (hidden when prices can't load).
            One screen below the 73px sticky nav on every size (content centred); phones get a compact 2-column grid. */}
        {marketPrices.length > 0 && (
        <section id="pricing" className="min-h-[calc(100svh-73px)] flex flex-col justify-center py-3 sm:py-12 lg:py-6 lg:[@media(max-height:700px)]:py-3 bg-gradient-to-b from-white to-primary-50/50 border-b border-neutral-200 scroll-mt-[73px]">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-3 sm:mb-8 lg:mb-6">
              <SectionBadge className="max-sm:hidden">{t("marketRates.badge")}</SectionBadge>
              <h2 className={`mb-2 ${landingType.sectionTitle}`}>
                {t("marketRates.title")}
              </h2>
              <p className={`max-sm:hidden lg:[@media(max-height:700px)]:hidden ${landingType.sectionSubtitle}`}>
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
                      <h3 className={`max-sm:!text-[13.5px] ${landingType.itemTitle}`}>
                        {many ? tSell(`groups.${category}`) : tileName(tiles[0], (c) => tSell(`items.${c}`), bn)}
                      </h3>
                      <p className={`max-sm:hidden mt-1 ${landingType.itemBody}`}>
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

        {/* OTHER AUDIENCES: households are covered by the rest of the page, so this is a compact
            dark band pointing collectors, recyclers and city authorities to their own portals. */}
        <section className="py-6 sm:py-14 bg-white border-b border-neutral-200">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-6xl mx-auto">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary-900 via-primary-800 to-[#0B4A3B] px-4 py-6 sm:px-10 sm:py-10 shadow-[0_24px_60px_-28px_rgba(7,59,46,0.6)]">
              <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary-500/20 blur-3xl" />
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(255,255,255,0.08)_1px,transparent_1.5px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />

              <div className="relative grid gap-5 sm:gap-8 lg:grid-cols-[0.9fr_1.6fr] lg:items-center lg:gap-10">
                <div>
                  <h2 className="font-heading text-2xl md:text-3xl font-bold leading-tight tracking-tight text-white">
                    {t("ecosystem.title")}
                  </h2>
                  <p className="mt-3 text-[15px] md:text-base leading-relaxed text-primary-100/85">
                    {t("ecosystem.subtitle")}
                  </p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-3 sm:gap-3">
                  {([
                    { key: "collector", icon: Truck, href: "/signup?role=COLLECTOR" },
                    { key: "dealer", icon: Building2, href: "/signup?role=DEALER" },
                    { key: "government", icon: Landmark, href: "/government/login" },
                  ] as const).map(({ key, icon: AudienceIcon, href }) => (
                    <a
                      key={key}
                      href={href}
                      className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-3.5 transition-colors hover:border-white/25 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-300 sm:flex-col sm:items-start sm:gap-0 sm:p-5"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-primary-100 ring-1 ring-white/15">
                        <AudienceIcon size={20} />
                      </span>
                      {/* phones: compact row (icon, title, link); from sm up: full card with a one-line description */}
                      <div className="flex min-w-0 flex-1 flex-col sm:w-full">
                        <h3 className="font-heading text-[16px] md:text-[17px] lg:text-[18px] font-bold leading-snug tracking-tight text-white sm:mt-4">
                          {t(`ecosystem.cards.${key}.title`)}
                        </h3>
                        <p className="mt-1.5 hidden text-[14px] leading-relaxed text-primary-100/80 sm:block">
                          {t(`ecosystem.cards.${key}.line`)}
                        </p>
                        <span className="mt-0.5 flex items-center gap-1 text-[13.5px] font-semibold text-primary-200 group-hover:text-white sm:mt-auto sm:pt-4 sm:text-[14px]">
                          {t(`ecosystem.cards.${key}.cta`)}
                          <ChevronRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </PageContainer>
        </section>

        <FeaturesSection plasticRate={plasticRate} />

        {/* IMPACT STATISTICS */}
        <ImpactSection initialStats={initialStats} />
        {/* The SDG / circular-economy section lives on /about: it speaks to partners, not households deciding to sell. */}
      </main>

      {/* FINAL CTA: a warm closing card with the mascot, the same main action as the hero,
          and a second, lighter path for people who want to check prices first. */}
      <section className="py-12 md:py-16 bg-white border-t border-neutral-200">
        <PageContainer className="px-6 md:px-12 lg:px-16 max-w-5xl mx-auto">
          <ScrollAnimation type="fade-up">
            <div className="relative overflow-hidden rounded-3xl border border-primary-100 bg-gradient-to-br from-primary-50 via-[#F4FBF7] to-white px-6 py-10 sm:px-12 sm:py-12">
              <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-primary-100/70 blur-3xl" />
              <div className="relative flex flex-col items-center gap-8 text-center md:flex-row md:text-left">
                <div className="relative h-28 w-28 shrink-0 sm:h-36 sm:w-36">
                  <Image src="/images/circuvo-bin.png" alt="" fill sizes="144px" className="object-contain" />
                </div>
                <div className="flex-1">
                  <h2 className={`mb-2 ${landingType.sectionTitle}`}>{t("finalCta.heading")}</h2>
                  <p className={`max-w-xl ${landingType.sectionSubtitle}`}>{t("finalCta.description")}</p>
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start">
                    <Button size="lg" href="/signup?role=USER" className="whitespace-nowrap bg-primary-600 hover:bg-primary-700 text-white rounded-[12px] !px-8 h-[52px] !text-[15px] font-semibold border-none shadow-sm">
                      {t("finalCta.cta")}
                    </Button>
                    <Button size="lg" variant="secondary" href="/#pricing" className="whitespace-nowrap rounded-[12px] !px-8 h-[52px] border border-primary-600/30 text-primary-700 !text-[15px] font-semibold bg-white hover:bg-primary-50 shadow-none">
                      {t("finalCta.secondary")}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </ScrollAnimation>
        </PageContainer>
      </section>

      <SiteFooter />
    </>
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
