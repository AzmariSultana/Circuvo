import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Button } from "@/components/Button";
import { SiteNavBar } from "@/components/SiteNavBar";
import { BrandLogo } from "@/components/BrandLogo";
import { NavAuthActions } from "@/components/NavAuthActions";
import { PageContainer } from "@/components/PageContainer";
import {
  Truck,
  Camera,
  MapPin,
  ShieldCheck,
  Gift,
  Route,
  ClipboardList,
  CheckCircle2,
  FileText,
  ThumbsUp,
  ArrowRight,
  Leaf,
} from "lucide-react";
import { HowItWorks } from "@/components/HowItWorks";
import { ScrollAnimation, ScrollAnimationChild } from "@/components/animations/ScrollAnimation";
import { FeaturesSection } from "@/components/FeaturesSection";
import { ImpactSection } from "@/components/ImpactSection";
import { SustainabilitySection } from "@/components/SustainabilitySection";
import { publicEnv } from "@/lib/env";
import { getTranslations } from "next-intl/server";

export default async function Home() {
  const t = await getTranslations("home");
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  if (token) {
    let dest: string | undefined;
    try {
      const payloadBase64 = token.split(".")[1];
      if (payloadBase64) {
        const payload = JSON.parse(Buffer.from(payloadBase64, "base64").toString());
        if (payload.role === "COLLECTOR") {
          dest = "/collector";
        } else if (payload.role === "ADMIN") {
          dest = "/admin";
        } else if (payload.role === "GOVERNMENT") {
          dest = "/government";
        } else if (payload.role === "USER") {
          dest = "/dashboard";
        }
        // Any other/unrecognized role: fall through and just show the
        // landing page rather than guessing a destination. Guessing wrong
        // here is what caused a real bug — GOVERNMENT used to fall through
        // to "/dashboard", which /dashboard's role guard immediately bounces
        // back to "/" (its default forbiddenRedirectTo), creating a genuine
        // redirect loop between this page and /dashboard for any account
        // whose role isn't explicitly handled above.
      }
    } catch {
      // Ignore parse errors, just show the landing page
    }
    if (dest) {
      redirect(dest);
    }
  }

  let initialStats = null;
  try {
    const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/landing/stats`, {
      next: { revalidate: 60 },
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
  } catch (err) {
    // Ignore fetch errors, will fallback on client or DEFAULT_STATS
  }

  return (
    <>
      <SiteNavBar />
      <main className="flex flex-col">
        {/* HERO SECTION */}
        <section id="home" className="relative bg-[#F4F8F5] pt-16 pb-16 md:pt-24 md:pb-20 lg:pt-32 lg:pb-24 flex flex-col justify-center overflow-hidden border-b border-emerald-100/50">
          {/* Subtle Ambient Gradients & Organic Shapes */}
          <div className="absolute inset-0 bg-[url('/noise.png')] opacity-[0.03] mix-blend-overlay pointer-events-none"></div>
          <div className="absolute top-0 right-0 w-full h-[800px] bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-100/50 via-transparent to-transparent pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 w-full h-[600px] bg-[radial-gradient(ellipse_at_bottom_left,_var(--tw-gradient-stops))] from-blue-100/40 via-transparent to-transparent pointer-events-none"></div>
          
          <div className="absolute top-1/4 right-1/4 w-[600px] h-[600px] bg-emerald-400/10 rounded-full blur-[120px] pointer-events-none"></div>
          <div className="absolute bottom-1/4 left-1/4 w-[500px] h-[500px] bg-blue-400/10 rounded-full blur-[120px] pointer-events-none"></div>
          
          <ScrollAnimation type="fade-up" triggerOnMount={true}>
            <PageContainer className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-8 items-center px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
              <div className="flex flex-col max-w-[540px]">
              {/* Pill Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 backdrop-blur-md text-neutral-800 text-[13px] font-semibold mb-3 md:mb-4 w-max border border-neutral-200 shadow-sm transition-all hover:bg-white">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                {t("hero.badge")}
              </div>

              {/* Headline */}
              <h1 className="font-heading text-3xl md:text-4xl lg:text-5xl font-extrabold text-neutral-900 mb-6 tracking-tight leading-[1.1] max-w-[560px]">
                {t.rich("hero.headline", {
                  highlight: (chunks) => (
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#114E29] to-emerald-500 relative inline-block whitespace-nowrap">{chunks}</span>
                  ),
                })}
              </h1>

              {/* Description */}
              <p className="font-body text-base md:text-lg font-medium text-neutral-600 mb-8 leading-relaxed max-w-[480px]">
                {t("hero.description")}
              </p>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <Button size="lg" href="/signup" className="bg-[#114E29] hover:bg-[#0A3019] text-white rounded-[12px] px-8 h-[52px] text-[15px] font-semibold transition-all hover:-translate-y-0.5 border-none shadow-[0_8px_20px_rgb(17,78,41,0.2)]">
                  {t("hero.ctaPrimary")}
                </Button>
                <Button size="lg" variant="secondary" href="#how-it-works" className="rounded-[12px] px-8 h-[52px] border-transparent text-[#114E29] text-[15px] font-semibold transition-all hover:-translate-y-0.5 bg-[#114E29]/5 hover:bg-[#114E29]/10 shadow-none">
                  {t("hero.ctaSecondary")}
                </Button>
              </div>
              
              {/* Trust Badges below CTA */}
              <div className="flex flex-wrap items-center gap-x-8 gap-y-4 pt-6 border-t border-[#114E29]/10">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-100/50 flex items-center justify-center">
                    <ShieldCheck className="text-[#114E29]" size={16} />
                  </div>
                  <span className="text-[13px] font-medium text-[#4B6358]">{t("hero.trust.verifiedCollectors")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-100/50 flex items-center justify-center">
                    <MapPin className="text-[#114E29]" size={16} />
                  </div>
                  <span className="text-[13px] font-medium text-[#4B6358]">{t("hero.trust.smartTracking")}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-100/50 flex items-center justify-center">
                    <Gift className="text-[#114E29]" size={16} />
                  </div>
                  <span className="text-[13px] font-medium text-[#4B6358]">{t("hero.trust.greenRewards")}</span>
                </div>
              </div>
            </div>

            <div className="relative lg:w-full lg:ml-auto flex items-center justify-center mt-12 lg:mt-0 min-h-[350px] md:min-h-[450px] lg:min-h-[500px] w-full overflow-visible">
              
              <div className="relative flex items-center justify-center w-full h-full">
                
                {/* 
                  SUBTLE ECO-TECH ENVIRONMENT (The Halo)
                  - No hard geometry, no solid circles
                  - Soft glowing depth and floating particles
                */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[280px] h-[280px] md:w-[400px] md:h-[400px] pointer-events-none z-0">
                  {/* Pale radial glow with subtle breathing/pulse */}
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[220px] h-[220px] md:w-[320px] md:h-[320px] bg-emerald-400/20 rounded-full blur-[60px] md:blur-[80px] animate-pulse"></div>

                  {/* Translucent, broken SVG orbital arcs (Static) */}
                  <svg className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[110%] h-[110%]" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" className="text-emerald-500/10" strokeWidth="0.5" strokeDasharray="60 40" strokeLinecap="round" />
                  </svg>
                  <svg className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[130%] h-[130%]" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" className="text-emerald-500/5" strokeWidth="0.3" strokeDasharray="30 70" strokeLinecap="round" />
                  </svg>

                  {/* Particles and Leaves (Static) */}
                  <div className="absolute top-[15%] left-[20%] w-1.5 h-1.5 bg-emerald-400/60 rounded-full blur-[0.5px]"></div>
                  <div className="absolute bottom-[25%] right-[15%] w-2 h-2 bg-emerald-300/40 rounded-full blur-[1px]"></div>
                  <div className="absolute top-[35%] right-[10%] w-1 h-1 bg-emerald-400/50 rounded-full blur-[0.5px]"></div>
                  
                  <div className="absolute top-[20%] right-[25%] text-emerald-400/30"><Leaf size={12} className="md:w-4 md:h-4" /></div>
                  <div className="absolute bottom-[15%] left-[22%] text-emerald-500/20"><Leaf size={10} className="md:w-3 md:h-3" /></div>
                </div>

                {/* 
                  MASCOT (Clear Visual Centerpiece)
                  - Subtle vertical float
                */}
                <div className="relative w-[220px] h-[220px] md:w-[320px] md:h-[320px] lg:w-[360px] lg:h-[360px] flex items-center justify-center group z-10 animate-float" style={{ animationDuration: '6s' }}>
                  <Image
                    src="/images/circuvo-bin.png"
                    alt="Circuvo Mascot"
                    fill
                    className="object-contain transition-transform duration-700 group-hover:scale-[1.02]"
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                  />
                  
                  {/* 
                    ASYMMETRIC, QUIET FEATURE CARDS
                    - Positioned naturally around the mascot
                    - Reduced in size and visual weight
                  */}
                  
                  {/* 1. AI Recognition (Top Center) */}
                  <div className="absolute top-[-5%] left-1/2 -translate-x-1/2 md:top-[-8%] pointer-events-auto bg-white/80 backdrop-blur-md pr-2 pl-1.5 py-1 md:pr-3 md:pl-2 md:py-1.5 rounded-full shadow-sm border border-white/60 flex items-center gap-1.5 md:gap-2 z-20 animate-float" style={{ animationDelay: '0.5s', animationDuration: '5s' }}>
                    <div className="w-5 h-5 md:w-6 md:h-6 rounded-full bg-emerald-50/80 flex items-center justify-center text-emerald-600">
                      <Camera size={10} className="md:w-3 md:h-3" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[7px] md:text-[8px] font-bold text-neutral-400 uppercase tracking-widest leading-none mb-0.5">{t("hero.card.aiVision.label")}</span>
                      <span className="text-[9px] md:text-[10px] font-medium text-[#1A2E22] leading-none whitespace-nowrap">{t("hero.card.aiVision.value")}</span>
                    </div>
                  </div>

                  {/* 2. Estimate (Top Right) */}
                  <div className="absolute top-[25%] right-[-10%] md:top-[25%] md:right-[-15%] pointer-events-auto bg-white/80 backdrop-blur-md pr-2 pl-1.5 py-1 md:pr-3 md:pl-2 md:py-1.5 rounded-full shadow-sm border border-white/60 flex items-center gap-1.5 md:gap-2 z-20 animate-float" style={{ animationDelay: '1.2s', animationDuration: '4.5s' }}>
                    <div className="w-5 h-5 md:w-6 md:h-6 rounded-full bg-[#F4F5F0]/80 flex items-center justify-center text-emerald-700">
                      <span className="font-bold text-[10px] md:text-[11px]">৳</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[7px] md:text-[8px] font-bold text-neutral-400 uppercase tracking-widest leading-none mb-0.5">{t("hero.card.estimate.label")}</span>
                      <span className="text-[9px] md:text-[10px] font-medium text-[#1A2E22] leading-none whitespace-nowrap">{t("hero.card.estimate.value")}</span>
                    </div>
                  </div>

                  {/* 3. Logistics (Bottom Right) */}
                  <div className="absolute bottom-[10%] right-[0%] md:bottom-[10%] md:right-[-5%] pointer-events-auto bg-white/80 backdrop-blur-md pr-2 pl-1.5 py-1 md:pr-3 md:pl-2 md:py-1.5 rounded-full shadow-sm border border-white/60 flex items-center gap-1.5 md:gap-2 z-20 animate-float" style={{ animationDelay: '0.8s', animationDuration: '5.5s' }}>
                    <div className="w-5 h-5 md:w-6 md:h-6 rounded-full bg-blue-50/80 flex items-center justify-center text-blue-500">
                      <Truck size={10} className="md:w-3 md:h-3" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[7px] md:text-[8px] font-bold text-neutral-400 uppercase tracking-widest leading-none mb-0.5">{t("hero.card.logistics.label")}</span>
                      <span className="text-[9px] md:text-[10px] font-medium text-[#1A2E22] leading-none whitespace-nowrap">{t("hero.card.logistics.value")}</span>
                    </div>
                  </div>

                  {/* 4. Impact Tracking (Bottom Left) */}
                  <div className="absolute bottom-[10%] left-[0%] md:bottom-[10%] md:left-[-5%] pointer-events-auto bg-white/80 backdrop-blur-md pr-2 pl-1.5 py-1 md:pr-3 md:pl-2 md:py-1.5 rounded-full shadow-sm border border-white/60 flex items-center gap-1.5 md:gap-2 z-20 animate-float" style={{ animationDelay: '1.5s', animationDuration: '5s' }}>
                    <div className="w-5 h-5 md:w-6 md:h-6 rounded-full bg-emerald-50/80 flex items-center justify-center text-emerald-600">
                      <Leaf size={10} className="md:w-3 md:h-3" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[7px] md:text-[8px] font-bold text-neutral-400 uppercase tracking-widest leading-none mb-0.5">{t("hero.card.impact.label")}</span>
                      <span className="text-[9px] md:text-[10px] font-medium text-[#1A2E22] leading-none whitespace-nowrap">{t("hero.card.impact.value")}</span>
                    </div>
                  </div>
                  
                  {/* 5. AI VISUAL REINFORCEMENT CARD (Top Left) */}
                  <div className="absolute top-[25%] left-[-10%] md:top-[25%] md:left-[-15%] pointer-events-auto bg-white/90 backdrop-blur-xl p-1 md:p-1.5 rounded-[12px] shadow-[0_4px_15px_-2px_rgba(0,0,0,0.06)] border border-white/60 flex flex-col items-center z-30 animate-float" style={{ animationDelay: '2s', animationDuration: '6s' }}>
                     <div className="w-10 h-10 md:w-12 md:h-12 relative mb-1 flex items-center justify-center">
                        <Image 
                          src="/images/plastic-bottle.png"
                          alt="Plastic Bottle"
                          fill
                          className="object-contain"
                          sizes="(max-width: 768px) 40px, 48px"
                        />
                        <div 
                          className="absolute inset-0 z-20 pointer-events-none" 
                          style={{ 
                            WebkitMaskImage: 'url(/images/plastic-bottle.png)', 
                            WebkitMaskSize: 'contain', 
                            WebkitMaskPosition: 'center', 
                            WebkitMaskRepeat: 'no-repeat',
                            maskImage: 'url(/images/plastic-bottle.png)', 
                            maskSize: 'contain', 
                            maskPosition: 'center', 
                            maskRepeat: 'no-repeat' 
                          }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-t from-emerald-500/10 to-transparent"></div>
                          <div className="w-full h-[2px] bg-emerald-400/90 absolute shadow-[0_0_8px_rgba(52,211,153,0.8)] animate-scan-bottle"></div>
                        </div>
                     </div>
                     <div className="flex flex-col w-full px-0.5 text-center pb-0.5">
                       <span className="text-[7px] md:text-[8px] font-bold text-[#1A2E22] leading-tight">{t("hero.card.scan.name")}</span>
                       <span className="text-[6px] md:text-[7px] font-bold text-emerald-600 leading-tight mt-0.5">{t("hero.card.scan.match")}</span>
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
      <section className="py-16 md:py-20 lg:py-24 bg-[#F2F6F9] border-t border-blue-100/50 relative overflow-hidden flex flex-col justify-center">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-0 w-full h-full bg-[url('/noise.png')] opacity-[0.02] mix-blend-overlay"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-emerald-300/10 via-blue-300/10 to-transparent rounded-full blur-[80px]"></div>
        </div>
        <PageContainer className="px-6 md:px-12 lg:px-16 max-w-4xl mx-auto text-center relative z-10">
          <ScrollAnimation type="fade-up">
            <h2 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-neutral-900 mb-3 tracking-tight leading-tight">{t("finalCta.heading")}</h2>
            <p className="font-body text-[15px] md:text-base text-neutral-600 max-w-lg mx-auto mb-8 leading-relaxed">
              {t("finalCta.description")}
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Button href="/signup" className="bg-[#114E29] hover:bg-green-800 text-white rounded-full px-8 h-[52px]">
                {t("finalCta.cta")}
              </Button>
            </div>
          </ScrollAnimation>
        </PageContainer>
      </section>

      {/* FOOTER */}
      <footer className="bg-white py-4 md:py-6 border-t border-neutral-200">
        <PageContainer className="px-6 md:px-12 lg:px-16 max-w-[800px] mx-auto flex flex-col items-center justify-center text-center gap-1.5">
          <BrandLogo footer />
          <p className="text-[13px] text-neutral-500 leading-tight">
            {t("footer.tagline")}
          </p>
          <p className="text-[12px] text-neutral-400 leading-tight mt-1">
            {t("footer.copyright", { year: new Date().getFullYear() })}
          </p>
        </PageContainer>
      </footer>
    </>
  );
}
