import Link from "next/link";
import { NavBar } from "@/components/NavBar";
import { BrandLogo } from "@/components/BrandLogo";
import { NavAuthActions } from "@/components/NavAuthActions";
import { PageContainer } from "@/components/PageContainer";
import { Button } from "@/components/Button";
import {
  UserCircle2, Leaf, ScanLine, Gift, Map,
  Truck, Route, BarChart3, Star,
  Factory, PackageOpen, Tag, PieChart
} from "lucide-react";
import { useTranslations } from "next-intl";

export default function SolutionsPage() {
  const t = useTranslations("solutions");
  const navLinks = [
    { label: t("nav.howItWorks"), href: "/#how-it-works" },
    { label: t("nav.impact"), href: "/#impact" },
    { label: t("nav.solution"), href: "/solutions" },
    { label: t("nav.about"), href: "/about" },
  ];

  return (
    <>
      <NavBar
        brand={<BrandLogo />}
        links={navLinks}
        actions={<NavAuthActions />}
      />

      <main className="flex flex-col min-h-screen bg-stone-50 pb-24">
        {/* HEADER SECTION */}
        <section className="relative bg-gradient-to-b from-stone-50 to-white py-10 md:py-12 lg:py-16 border-b border-neutral-100 overflow-hidden">
          <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-emerald-400/5 rounded-full blur-[100px] pointer-events-none"></div>
          <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] bg-blue-400/5 rounded-full blur-[100px] pointer-events-none"></div>
          <PageContainer className="flex flex-col items-center text-center max-w-3xl mx-auto px-6 md:px-12 lg:px-16">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-[13px] font-semibold mb-4 shadow-sm border border-emerald-100/50">
              {t("hero.badge")}
            </div>
            <h1 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-neutral-900 mb-3 tracking-tight leading-tight">
              {t.rich("hero.headline", {
                highlight: (chunks) => (
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-emerald-400">{chunks}</span>
                ),
              })}
            </h1>
            <p className="font-body text-[15px] md:text-base text-neutral-600 leading-relaxed max-w-[600px] mb-2">
              {t("hero.description")}
            </p>
          </PageContainer>
        </section>

        {/* SOLUTIONS GRID */}
        <section className="py-12 md:py-16 lg:py-20 bg-gradient-to-b from-white to-stone-50 border-b border-neutral-100 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-gradient-to-bl from-blue-400/5 to-transparent rounded-bl-full pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-gradient-to-tr from-emerald-400/5 to-transparent rounded-tr-full pointer-events-none" />
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-5xl mx-auto">
              
              {/* Card 1: Individuals */}
              <div className="bg-white/80 backdrop-blur-sm rounded-[24px] p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-neutral-200/60 transition-all duration-300 hover:-translate-y-1 flex flex-col h-full group relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                <div className="relative z-10 flex flex-col h-full">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100/50 border border-blue-100/50 text-blue-600 flex items-center justify-center mb-6 group-hover:scale-105 transition-transform shadow-sm">
                    <UserCircle2 size={28} />
                  </div>
                  <h3 className="font-heading text-lg md:text-xl font-bold text-neutral-900 mb-2 tracking-tight">{t("individuals.title")}</h3>
                <p className="text-sm md:text-[15px] text-neutral-600 leading-relaxed mb-8">
                  {t("individuals.description")}
                </p>
                <ul className="space-y-5 mt-auto">
                  <li className="flex items-start gap-3">
                    <ScanLine className="text-blue-500 shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-sm font-semibold text-neutral-900">{t("individuals.features.aiRecognition.title")}</h4>
                      <p className="text-neutral-600 text-xs mt-1 leading-relaxed">{t("individuals.features.aiRecognition.description")}</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Map className="text-blue-500 shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-sm font-semibold text-neutral-900">{t("individuals.features.smartPickup.title")}</h4>
                      <p className="text-neutral-600 text-xs mt-1 leading-relaxed">{t("individuals.features.smartPickup.description")}</p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <Gift className="text-blue-500 shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-sm font-semibold text-neutral-900">{t("individuals.features.greenRewards.title")}</h4>
                      <p className="text-neutral-600 text-xs mt-1 leading-relaxed">{t("individuals.features.greenRewards.description")}</p>
                    </div>
                  </li>
                </ul>
              </div>
            </div>

              {/* Card 2: Collectors */}
              <div className="bg-white/80 backdrop-blur-sm rounded-[24px] p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-neutral-200/60 transition-all duration-300 hover:-translate-y-1 flex flex-col h-full group relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                <div className="relative z-10 flex flex-col h-full">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100/50 border border-emerald-100/50 text-emerald-600 flex items-center justify-center mb-6 group-hover:scale-105 transition-transform shadow-sm">
                    <Truck size={28} />
                  </div>
                  <h3 className="font-heading text-lg md:text-xl font-bold text-neutral-900 mb-2 tracking-tight">{t("collectors.title")}</h3>
                  <p className="text-sm md:text-[15px] text-neutral-600 leading-relaxed mb-8">
                    {t("collectors.description")}
                  </p>
                  <ul className="space-y-5 mt-auto">
                    <li className="flex items-start gap-3">
                      <Route className="text-emerald-500 shrink-0 mt-0.5" size={20} />
                      <div>
                        <h4 className="font-heading text-sm font-semibold text-neutral-900">{t("collectors.features.routeOptimization.title")}</h4>
                        <p className="text-neutral-600 text-xs mt-1 leading-relaxed">{t("collectors.features.routeOptimization.description")}</p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <BarChart3 className="text-emerald-500 shrink-0 mt-0.5" size={20} />
                      <div>
                        <h4 className="font-heading text-sm font-semibold text-neutral-900">{t("collectors.features.earningsTracker.title")}</h4>
                        <p className="text-neutral-600 text-xs mt-1 leading-relaxed">{t("collectors.features.earningsTracker.description")}</p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <Star className="text-emerald-500 shrink-0 mt-0.5" size={20} />
                      <div>
                        <h4 className="font-heading text-sm font-semibold text-neutral-900">{t("collectors.features.verifiedStatus.title")}</h4>
                        <p className="text-neutral-600 text-xs mt-1 leading-relaxed">{t("collectors.features.verifiedStatus.description")}</p>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </PageContainer>
        </section>

        {/* CTA SECTION */}
        <section className="py-10 md:py-12 lg:py-16 bg-gradient-to-b from-stone-50 to-white border-t border-neutral-100 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(#e5e5e5_1px,transparent_1px)] [background-size:20px_20px] opacity-[0.4]"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-emerald-400/5 to-blue-400/5 rounded-full blur-[100px] pointer-events-none"></div>
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-3xl mx-auto text-center relative z-10">
            <h2 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-neutral-900 mb-3 tracking-tight leading-tight">{t("cta.heading")}</h2>
            <p className="font-body text-[15px] md:text-base text-neutral-600 max-w-xl mx-auto mb-8 leading-relaxed">
              {t("cta.description")}
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Button size="lg" href="/signup?role=user" className="bg-[#114E29] hover:bg-green-800 text-white rounded-full px-8 h-[48px] shadow-[0_8px_20px_rgb(17,78,41,0.15)] transition-transform hover:-translate-y-0.5 border-none">
                {t("cta.button")}
              </Button>
            </div>
          </PageContainer>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="bg-white py-6 md:py-8 border-t border-neutral-200">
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
