import Image from "next/image";
import { Button } from "@/components/Button";
import { SiteNavBar } from "@/components/SiteNavBar";
import { BrandLogo } from "@/components/BrandLogo";
import { PageContainer } from "@/components/PageContainer";
import {
  Truck,
  Camera,
  MapPin,
  ShieldCheck,
  Gift,
  Leaf,
} from "lucide-react";
import { HowItWorks } from "@/components/HowItWorks";
import { ScrollAnimation } from "@/components/animations/ScrollAnimation";
import { FeaturesSection } from "@/components/FeaturesSection";
import { ImpactSection } from "@/components/ImpactSection";
import { SustainabilitySection } from "@/components/SustainabilitySection";
import { publicEnv } from "@/lib/env";
import { getSupportHotline, getSupportHotlineHref } from "@/lib/support";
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
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white text-neutral-800 text-body-sm font-semibold mb-3 md:mb-4 w-max border border-neutral-200 shadow-sm">
                <span className="inline-block h-2 w-2 rounded-full bg-primary-500" aria-hidden />
                {t("hero.badge")}
              </div>

              {/* Headline */}
              <h1 className="font-heading text-3xl md:text-4xl lg:text-5xl font-extrabold text-neutral-900 mb-6 tracking-tight leading-[1.1] max-w-[560px]">
                {t.rich("hero.headline", {
                  highlight: (chunks) => (
                    <span className="text-primary-700 relative inline-block whitespace-nowrap">{chunks}</span>
                  ),
                })}
              </h1>

              {/* Description */}
              <p className="font-body text-base md:text-lg font-medium text-neutral-600 mb-8 leading-relaxed max-w-[480px]">
                {t("hero.description")}
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <Button size="lg" href="/signup" className="bg-primary-700 hover:bg-primary-800 text-white rounded-[12px] px-8 h-[52px] text-[15px] font-semibold transition-colors border-none shadow-sm">
                  {t("hero.ctaPrimary")}
                </Button>
                <Button size="lg" variant="secondary" href="#how-it-works" className="rounded-[12px] px-8 h-[52px] border border-primary-700/20 text-primary-700 text-[15px] font-semibold transition-colors bg-white hover:bg-primary-50 shadow-none">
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
                  
                  {/* 1. AI Recognition (Top Center) */}
                  <div className="hidden sm:flex absolute top-[-8%] left-1/2 -translate-x-1/2 bg-white px-3 py-2 rounded-full shadow-sm border border-neutral-200 items-center gap-2 z-20">
                    <div className="w-7 h-7 rounded-full bg-primary-50 flex items-center justify-center text-primary-700">
                      <Camera size={14} />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[14px] font-semibold text-neutral-600 leading-none">{t("hero.card.aiVision.label")}</span>
                      <span className="text-[14px] font-semibold text-neutral-900 leading-none mt-1 whitespace-nowrap">{t("hero.card.aiVision.value")}</span>
                    </div>
                  </div>

                  {/* 2. Estimate (Top Right) */}
                  <div className="hidden sm:flex absolute top-[25%] right-[-15%] bg-white px-3 py-2 rounded-full shadow-sm border border-neutral-200 items-center gap-2 z-20">
                    <div className="w-7 h-7 rounded-full bg-primary-50 flex items-center justify-center text-primary-700">
                      <span className="font-bold text-[14px]">৳</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[14px] font-semibold text-neutral-600 leading-none">{t("hero.card.estimate.label")}</span>
                      <span className="text-[14px] font-semibold text-neutral-900 leading-none mt-1 whitespace-nowrap">{t("hero.card.estimate.value")}</span>
                    </div>
                  </div>

                  {/* 3. Logistics (Bottom Right) */}
                  <div className="hidden sm:flex absolute bottom-[10%] right-[-5%] bg-white px-3 py-2 rounded-full shadow-sm border border-neutral-200 items-center gap-2 z-20">
                    <div className="w-7 h-7 rounded-full bg-info-50 flex items-center justify-center text-info-700">
                      <Truck size={14} />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[14px] font-semibold text-neutral-600 leading-none">{t("hero.card.logistics.label")}</span>
                      <span className="text-[14px] font-semibold text-neutral-900 leading-none mt-1 whitespace-nowrap">{t("hero.card.logistics.value")}</span>
                    </div>
                  </div>

                  {/* 4. Impact Tracking (Bottom Left) */}
                  <div className="hidden sm:flex absolute bottom-[10%] left-[-5%] bg-white px-3 py-2 rounded-full shadow-sm border border-neutral-200 items-center gap-2 z-20">
                    <div className="w-7 h-7 rounded-full bg-primary-50 flex items-center justify-center text-primary-700">
                      <Leaf size={14} />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[14px] font-semibold text-neutral-600 leading-none">{t("hero.card.impact.label")}</span>
                      <span className="text-[14px] font-semibold text-neutral-900 leading-none mt-1 whitespace-nowrap">{t("hero.card.impact.value")}</span>
                    </div>
                  </div>
                  
                  {/* 5. AI Visual Card (Top Left) */}
                  <div className="hidden sm:flex absolute top-[25%] left-[-15%] bg-white p-2 rounded-[12px] shadow-md border border-neutral-200 flex-col items-center z-30">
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
                       <span className="text-[14px] font-bold text-neutral-900 leading-tight">{t("hero.card.scan.name")}</span>
                       <span className="text-[14px] font-bold text-primary-700 leading-tight mt-1">{t("hero.card.scan.match")}</span>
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

      {/* FOOTER */}
      <footer className="bg-white py-4 md:py-6 border-t border-neutral-200">
        <PageContainer className="px-6 md:px-12 lg:px-16 max-w-[800px] mx-auto flex flex-col items-center justify-center text-center gap-2">
          <BrandLogo footer />
          <p className="text-body-sm text-neutral-600 leading-tight">
            {t("footer.tagline")}
          </p>
          <p className="text-body-sm text-neutral-700 leading-tight">
            {t("footer.hotlinePrefix")}{" "}
            <a
              href={getSupportHotlineHref()}
              className="font-data font-semibold text-primary-700 hover:underline"
            >
              {getSupportHotline()}
            </a>
          </p>
          <p className="text-[14px] text-neutral-600 leading-tight mt-1">
            {t("footer.copyright", { year: new Date().getFullYear() })}
          </p>
        </PageContainer>
      </footer>
    </>
  );
}
