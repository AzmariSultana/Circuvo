import Image from "next/image";
import { Button } from "@/components/Button";
import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { PageContainer } from "@/components/PageContainer";
import {
  Truck,
  MapPin,
  ShieldCheck,
  Gift,
  Leaf,
  CheckCircle2,
  Home as HomeIcon,
  Building2,
  Landmark,
} from "lucide-react";
import { HowItWorks } from "@/components/HowItWorks";
import { ScrollAnimation } from "@/components/animations/ScrollAnimation";
import { FeaturesSection } from "@/components/FeaturesSection";
import { ImpactSection } from "@/components/ImpactSection";
import { SustainabilitySection } from "@/components/SustainabilitySection";
import { MaterialCategorySticker } from "@/components/illustrations/EcoIllustrations";
import { publicEnv } from "@/lib/env";
import { getTranslations } from "next-intl/server";

export default async function Home() {
  const t = await getTranslations("home");
  // No auto-redirect: a browser can be signed in to several portals at once
  // (household, collector, admin, government), so the landing page always
  // renders and the nav's dashboard link goes to the portal last used.

  let initialStats = null;
  try {
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/landing/stats`, {
      next: { revalidate: 300 },
    });
    if (res.ok) {
      const json = await res.json();
      initialStats = {
        totalWasteRecycled: typeof json.data?.totalWasteRecycled === 'number' ? json.data.totalWasteRecycled : 0,
        completedPickups: typeof json.data?.completedPickups === 'number' ? json.data.completedPickups : 0,
        verifiedCollectors: typeof json.data?.verifiedCollectors === 'number' ? json.data.verifiedCollectors : 0,
        co2Reduced: typeof json.data?.co2Reduced === 'number' ? json.data.co2Reduced : 0,
      };
    }
  } catch {
    // Ignore fetch errors, will fallback on client or DEFAULT_STATS
  }

  return (
    <>
      <SiteNavBar />
      <main className="flex flex-col">
        {/* HERO SECTION */}
        <section id="home" className="relative bg-primary-50/40 pt-16 pb-16 md:pt-24 md:pb-20 lg:pt-32 lg:pb-24 flex flex-col justify-center overflow-hidden border-b border-neutral-200">
          <ScrollAnimation type="fade-up" triggerOnMount={true}>
            <PageContainer className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-8 items-center px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
              <div className="flex flex-col max-w-[540px]">
              {/* Pill Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-neutral-800 text-body-sm font-semibold mb-3 md:mb-4 w-fit max-w-full border border-neutral-200 shadow-sm">
                <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-primary-500" aria-hidden />
                <span className="truncate">{t("hero.badge")}</span>
              </div>

              {/* Headline */}
              <h1 className="font-heading text-3xl md:text-4xl lg:text-5xl font-extrabold text-neutral-900 mb-6 tracking-tight leading-[1.1] max-w-[560px]">
                {t.rich("hero.headline", {
                  highlight: (chunks) => (
                    <span className="text-primary-700 relative inline-block sm:whitespace-nowrap">{chunks}</span>
                  ),
                })}
              </h1>

              {/* Description */}
              <p className="font-body text-base md:text-lg font-medium text-neutral-600 mb-8 leading-relaxed max-w-[480px]">
                {t("hero.description")}
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <Button size="lg" href="/signup?role=USER" className="bg-primary-600 hover:bg-primary-700 text-white rounded-[12px] px-8 h-[52px] text-[15px] font-semibold transition-colors border-none shadow-sm">
                  {t("hero.ctaPrimary")}
                </Button>
                <Button size="lg" variant="secondary" href="/signup?role=COLLECTOR" className="rounded-[12px] px-8 h-[52px] border border-primary-600/30 text-primary-700 text-[15px] font-semibold transition-colors bg-white hover:bg-primary-50 shadow-none">
                  {t("hero.ctaSecondary")}
                </Button>
              </div>
              
              {/* Trust Badges below CTA */}
              <div className="flex flex-wrap items-center gap-x-8 gap-y-4 pt-6 border-t border-neutral-200">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary-50 flex items-center justify-center">
                    <ShieldCheck className="text-primary-700" size={16} />
                  </div>
                  <span className="text-body-sm font-medium text-neutral-700">{t("hero.trust.verifiedCollectors")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary-50 flex items-center justify-center">
                    <MapPin className="text-primary-700" size={16} />
                  </div>
                  <span className="text-body-sm font-medium text-neutral-700">{t("hero.trust.smartTracking")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary-50 flex items-center justify-center">
                    <Gift className="text-primary-700" size={16} />
                  </div>
                  <span className="text-body-sm font-medium text-neutral-700">{t("hero.trust.greenRewards")}</span>
                </div>
              </div>
            </div>

            <div className="relative lg:w-full lg:ml-auto flex items-center justify-center mt-12 lg:mt-0 min-h-[350px] md:min-h-[450px] lg:min-h-[500px] w-full overflow-visible">
              
              <div className="relative flex items-center justify-center w-full h-full">
                
                {/* Subtle geometric frame around mascot */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] h-[280px] md:w-[400px] md:h-[400px] pointer-events-none z-0">
                  <svg className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[110%] h-[110%]" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" className="text-primary-500/15" strokeWidth="0.5" strokeDasharray="60 40" strokeLinecap="round" />
                  </svg>
                  <svg className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[130%] h-[130%]" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" className="text-primary-500/10" strokeWidth="0.3" strokeDasharray="30 70" strokeLinecap="round" />
                  </svg>
                  <div className="absolute top-[20%] right-[25%] text-primary-500/30"><Leaf size={12} className="md:w-4 md:h-4" /></div>
                  <div className="absolute bottom-[15%] left-[22%] text-primary-500/20"><Leaf size={12} className="md:w-4 md:h-4" /></div>
                </div>

                {/* Mascot Centerpiece */}
                <div className="relative w-[220px] h-[220px] md:w-[320px] md:h-[320px] lg:w-[360px] lg:h-[360px] flex items-center justify-center group z-10">
                  <Image
                    src="/images/circuvo-bin.png"
                    alt="Circuvo Mascot"
                    fill
                    className="object-contain transition-transform duration-700 group-hover:scale-[1.02]"
                    priority
                    sizes="(max-width: 768px) 220px, 360px"
                  />
                  
                  {/* 1. Pickup Confirmed (Top Center) */}
                  <div className="hidden sm:flex absolute top-[-8%] left-1/2 -translate-x-1/2 bg-white px-4 py-2 rounded-full shadow-sm border border-neutral-200 items-center gap-2 z-20">
                    <div className="w-7 h-7 rounded-full bg-primary-50 flex items-center justify-center text-primary-600">
                      <CheckCircle2 size={15} />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[12px] font-semibold text-neutral-500 leading-none">Pickup Confirmed</span>
                      <span className="text-[14px] font-bold text-neutral-900 leading-none mt-1 whitespace-nowrap">Collector arriving in 25 mins</span>
                    </div>
                  </div>

                  {/* 2. You Earned BDT (Top Right) */}
                  <div className="hidden sm:flex absolute top-[25%] right-[-15%] bg-white px-4 py-2 rounded-full shadow-sm border border-neutral-200 items-center gap-2 z-20">
                    <div className="w-7 h-7 rounded-full bg-primary-50 flex items-center justify-center text-primary-700">
                      <span className="font-bold text-[14px]">৳</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[12px] font-semibold text-neutral-500 leading-none">You Earned</span>
                      <span className="text-[15px] font-extrabold font-data text-primary-700 leading-none mt-1 whitespace-nowrap">৳320 · 14.5 kg</span>
                    </div>
                  </div>

                  {/* 3. Logistics (Bottom Right) */}
                  <div className="hidden sm:flex absolute bottom-[10%] right-[-5%] bg-white px-3 py-2 rounded-full shadow-sm border border-neutral-200 items-center gap-2 z-20">
                    <div className="w-7 h-7 rounded-full bg-info-50 flex items-center justify-center text-info-700">
                      <Truck size={14} />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[12px] font-semibold text-neutral-500 leading-none">{t("hero.card.logistics.label")}</span>
                      <span className="text-[14px] font-semibold text-neutral-900 leading-none mt-1 whitespace-nowrap">{t("hero.card.logistics.value")}</span>
                    </div>
                  </div>

                  {/* 4. Impact Tracking (Bottom Left) */}
                  <div className="hidden sm:flex absolute bottom-[10%] left-[-5%] bg-white px-3 py-2 rounded-full shadow-sm border border-neutral-200 items-center gap-2 z-20">
                    <div className="w-7 h-7 rounded-full bg-primary-50 flex items-center justify-center text-primary-700">
                      <Leaf size={14} />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[12px] font-semibold text-neutral-500 leading-none">{t("hero.card.impact.label")}</span>
                      <span className="text-[14px] font-semibold text-neutral-900 leading-none mt-1 whitespace-nowrap">{t("hero.card.impact.value")}</span>
                    </div>
                  </div>

                  {/* 5. Sorted Material Card (Top Left) */}
                  <div className="hidden sm:flex absolute top-[25%] left-[-15%] bg-white p-3 rounded-[12px] shadow-md border border-neutral-200 flex-col items-center z-30">
                     <div className="w-12 h-12 relative mb-1 flex items-center justify-center">
                        <Image 
                          src="/images/plastic-bottle.png"
                          alt="Plastic Bottle"
                          fill
                          className="object-contain"
                          sizes="48px"
                        />
                     </div>
                     <div className="flex flex-col w-full px-1 text-center">
                       <span className="text-[13px] font-bold text-neutral-900 leading-tight">PET Plastic</span>
                       <span className="text-[12px] font-bold font-data text-primary-600 leading-tight mt-1">৳18–35 / kg</span>
                     </div>
                  </div>

                </div>
              </div>
            </div>
          </PageContainer>
        </ScrollAnimation>
      </section>
      {/* HOW IT WORKS */}
        <HowItWorks />

        {/* INDICATIVE SCRAP CATEGORIES & MARKET RATES */}
        <section id="pricing" className="py-16 md:py-20 bg-white border-b border-neutral-200">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-block px-3 py-1 rounded-full bg-primary-50 text-primary-700 text-xs font-bold uppercase tracking-wider mb-3">
                Transparent Market Rates
              </span>
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-neutral-900 mb-3">
                Indicative Scrap Categories &amp; Prices
              </h2>
              <p className="text-neutral-600 text-[15px]">
                Sell your sorted household recyclables at transparent, market-linked rates across Dhaka.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { name: "Paper & Newspapers", category: "PAPER", examples: "Newspapers, books, magazines, office paper", rate: "৳12 – 22 / kg" },
                { name: "Corrugated Cardboard", category: "CARDBOARD", examples: "Shipping cartons, packaging boxes, kraft board", rate: "৳10 – 18 / kg" },
                { name: "Plastics (PET / HDPE)", category: "PLASTIC", examples: "Water bottles, containers, packaging, jugs", rate: "৳18 – 35 / kg" },
                { name: "Metals (Iron / Aluminum)", category: "METAL", examples: "Pipes, cans, utensils, wires, scrap metal", rate: "৳35 – 120 / kg" },
                { name: "Electronics (E-Waste)", category: "ELECTRONIC", examples: "Old phones, cables, small appliances, PCBs", rate: "৳50 – 300 / kg" },
                { name: "Glass Bottles & Jars", category: "GLASS", examples: "Beverage bottles, jars, intact glassware", rate: "৳5 – 12 / kg" },
              ].map((cat) => (
                <div
                  key={cat.name}
                  className="rounded-3xl border border-[#DFECE5] bg-gradient-to-br from-[#FFFFFF] via-[#F9FCFA] to-[#EAF7F1] p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 shadow-[0_4px_18px_-4px_rgba(13,87,71,0.05)] hover:-translate-y-[1px] hover:border-primary-300 transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <MaterialCategorySticker category={cat.category} className="h-12 w-14 sm:h-14 sm:w-16 shrink-0" />
                    <div className="min-w-0">
                      <h3 className="font-heading text-[16px] font-bold text-neutral-900 leading-snug">{cat.name}</h3>
                      <p className="text-[13px] text-neutral-600 mt-1 line-clamp-2">{cat.examples}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-white/90 px-3 py-1 font-data text-[13px] font-extrabold text-[#15803D] border border-[#C6E7D7] shadow-sm">
                    {cat.rate}
                  </span>
                </div>
              ))}
            </div>

            <p className="text-center text-[13px] text-neutral-500 mt-6">
              * Prices shown are indicative market rates and may vary by location, material purity, and collector offer.
            </p>
          </PageContainer>
        </section>

        {/* FOUR STAKEHOLDER ECOSYSTEM CARDS */}
        <section className="py-16 md:py-20 bg-neutral-50 border-b border-neutral-200">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-block px-3 py-1 rounded-full bg-primary-50 text-primary-700 text-xs font-bold uppercase tracking-wider mb-3">
                Connected Circular Economy
              </span>
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-neutral-900 mb-3">
                Built for Every Stakeholder in the Value Chain
              </h2>
              <p className="text-neutral-600 text-[15px]">
                Connecting households, local collectors, commercial recyclers, and municipal authorities in one verified network.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  title: "For Households",
                  badge: "Seller Portal",
                  icon: HomeIcon,
                  points: [
                    "Schedule doorstep scrap pickups",
                    "Transparent per-kg pricing & weighing",
                    "Instant Cash or bKash/Nagad payout",
                    "Earn Green Points & digital receipts",
                  ],
                  ctaLabel: "Sell Your Scrap",
                  ctaHref: "/signup?role=USER",
                },
                {
                  title: "For Scrap Collectors",
                  badge: "Collector Portal",
                  icon: Truck,
                  points: [
                    "Receive nearby verified pickup jobs",
                    "Optimize daily collection routes",
                    "Sell stock to verified scrap dealers",
                    "Submit municipal material handovers",
                  ],
                  ctaLabel: "Join as Collector",
                  ctaHref: "/signup?role=COLLECTOR",
                },
                {
                  title: "For Recycling Businesses",
                  badge: "Dealer / Recycler Portal",
                  icon: Building2,
                  points: [
                    "Publish live per-kg buying rates",
                    "Source sorted scrap from collectors",
                    "Verify weights & issue digital receipts",
                    "Track material inventory & supply",
                  ],
                  ctaLabel: "Register as Dealer",
                  ctaHref: "/signup?role=DEALER",
                },
                {
                  title: "For Municipal Authorities",
                  badge: "Government Portal",
                  icon: Landmark,
                  points: [
                    "Monitor ward-level waste diversion",
                    "Track authorized collection programs",
                    "Verify municipal handover chains",
                    "Export Solid Waste Rules 2021 reports",
                  ],
                  ctaLabel: "Municipal Login",
                  ctaHref: "/login",
                },
              ].map((card, idx) => {
                const IconComp = card.icon;
                const isPrimaryHighlight = idx === 0;
                return (
                  <div
                    key={card.title}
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
                          {card.badge}
                        </span>
                      </div>
                      <h3 className="font-heading text-[18px] font-bold text-neutral-900 mb-3">{card.title}</h3>
                      <ul className="space-y-2 mb-6">
                        {card.points.map((pt) => (
                          <li key={pt} className="flex items-start gap-2 text-[13px] text-neutral-600">
                            <CheckCircle2 size={15} className="text-primary-600 shrink-0 mt-1" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <Button
                      href={card.ctaHref}
                      variant="secondary"
                      className="w-full justify-center rounded-xl border border-primary-600/30 bg-white text-primary-700 hover:bg-primary-50 text-[14px] font-semibold"
                    >
                      {card.ctaLabel}
                    </Button>
                  </div>
                );
              })}
            </div>
          </PageContainer>
        </section>

        <FeaturesSection />

        {/* IMPACT STATISTICS */}
        <div id="impact">
          <ImpactSection initialStats={initialStats} />
        </div>
        
        {/* SUSTAINABILITY & CIRCULAR IMPACT */}
        <SustainabilitySection />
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
