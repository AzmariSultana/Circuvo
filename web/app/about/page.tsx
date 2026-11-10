import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { PageContainer } from "@/components/PageContainer";
import { SustainabilitySection } from "@/components/SustainabilitySection";
import { RecyclingHeroArtwork, BangladeshMapArtwork } from "@/components/illustrations/EcoIllustrations";
import { Leaf, Users, ShieldCheck, Target, Globe, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description: "How Circuvo connects households, collectors, commercial recyclers, and city corporations across Bangladesh.",
};

export default function AboutPage() {
  const t = useTranslations("about");

  return (
    <>
      <SiteNavBar />
      <main className="flex flex-col min-h-screen bg-[#F8FAF9] pb-16">
        {/* HEADER SECTION */}
        <section className="relative bg-gradient-to-br from-[#FFFFFF] via-[#EFF9F4] to-[#DCF2E7] py-12 md:py-16 lg:py-20 border-b border-[#DFECE5] overflow-hidden">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 flex flex-col items-start text-left">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 text-[#147D64] text-[13px] font-bold uppercase tracking-wider mb-4 shadow-sm border border-[#B6E2CC]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t("hero.badge")}</span>
                </div>
                <h1 className="font-heading text-3xl md:text-4xl lg:text-5xl font-extrabold text-[#152822] mb-4 tracking-tight leading-tight">
                  {t.rich("hero.headline", {
                    highlight: (chunks) => (
                      <span className="text-[#147D64]">{chunks}</span>
                    ),
                  })}
                </h1>
                <p className="font-body text-[15px] md:text-lg text-[#526B62] leading-relaxed max-w-2xl">
                  {t("hero.description")}
                </p>
              </div>
              <div className="lg:col-span-5 flex justify-center lg:justify-end">
                <div className="rounded-3xl border border-[#CBEAD9] bg-white/85 p-4 shadow-sm">
                  <RecyclingHeroArtwork className="h-36 w-56 sm:h-44 sm:w-64" />
                </div>
              </div>
            </div>
          </PageContainer>
        </section>

        {/* MISSION & VISION */}
        <section className="py-12 md:py-16 bg-[#F8FAF9] border-b border-[#DFECE5]">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {/* Mission Card */}
              <div className="rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#F7FCF9] to-[#E6F6EE] p-6 md:p-8 shadow-sm border border-[#CBEAD9] transition-all duration-300 group relative overflow-hidden">
                <div className="relative z-10">
                  <div className="w-14 h-14 rounded-2xl bg-white text-[#147D64] flex items-center justify-center mb-6 border border-[#CBEAD9] shadow-sm">
                    <Target size={26} />
                  </div>
                  <h2 className="font-heading text-xl md:text-2xl font-bold text-[#152822] mb-3 tracking-tight leading-tight">
                    {t("mission.title")}
                  </h2>
                  <p className="font-body text-[15px] text-[#526B62] leading-relaxed">
                    {t("mission.description")}
                  </p>
                </div>
              </div>

              {/* Vision Card */}
              <div className="rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#F5F9FF] to-[#EBF3FF] p-6 md:p-8 shadow-sm border border-[#D4E3FC] transition-all duration-300 group relative overflow-hidden">
                <div className="relative z-10">
                  <div className="w-14 h-14 rounded-2xl bg-white text-[#2563EB] flex items-center justify-center mb-6 border border-[#D4E3FC] shadow-sm">
                    <Globe size={26} />
                  </div>
                  <h2 className="font-heading text-xl md:text-2xl font-bold text-[#152822] mb-3 tracking-tight leading-tight">
                    {t("vision.title")}
                  </h2>
                  <p className="font-body text-[15px] text-[#526B62] leading-relaxed">
                    {t("vision.description")}
                  </p>
                </div>
                <BangladeshMapArtwork className="pointer-events-none absolute -bottom-4 -right-4 h-36 w-36 opacity-25" />
              </div>
            </div>
          </PageContainer>
        </section>

        {/* GOALS & IMPACT */}
        <section className="py-12 md:py-16 bg-white relative overflow-hidden border-b border-[#DFECE5]">
          <PageContainer className="px-6 md:px-12 lg:px-16 relative z-10 max-w-7xl mx-auto">
            <div className="text-center mb-10 md:mb-12">
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-[#152822] mb-3 tracking-tight leading-tight">
                {t("goals.title")}
              </h2>
              <p className="font-body text-[15px] md:text-base text-[#526B62] max-w-2xl mx-auto leading-relaxed">
                {t("goals.subtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-3xl bg-gradient-to-b from-[#FFFFFF] to-[#F2FAF6] p-6 border border-[#DFECE5] shadow-sm hover:shadow-md transition-all">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center mb-5 shadow-sm">
                  <Leaf size={22} />
                </div>
                <h3 className="font-heading text-lg font-bold text-[#152822] mb-2 tracking-tight">
                  {t("goals.carbon.title")}
                </h3>
                <p className="text-sm md:text-[15px] text-[#526B62] leading-relaxed">
                  {t("goals.carbon.description")}
                </p>
              </div>

              <div className="rounded-3xl bg-gradient-to-b from-[#FFFFFF] to-[#F2FAF6] p-6 border border-[#DFECE5] shadow-sm hover:shadow-md transition-all">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center mb-5 shadow-sm">
                  <Users size={22} />
                </div>
                <h3 className="font-heading text-lg font-bold text-[#152822] mb-2 tracking-tight">
                  {t("goals.collectors.title")}
                </h3>
                <p className="text-sm md:text-[15px] text-[#526B62] leading-relaxed">
                  {t("goals.collectors.description")}
                </p>
              </div>

              <div className="rounded-3xl bg-gradient-to-b from-[#FFFFFF] to-[#F2FAF6] p-6 border border-[#DFECE5] shadow-sm hover:shadow-md transition-all">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center mb-5 shadow-sm">
                  <ShieldCheck size={22} />
                </div>
                <h3 className="font-heading text-lg font-bold text-[#152822] mb-2 tracking-tight">
                  {t("goals.transparency.title")}
                </h3>
                <p className="text-sm md:text-[15px] text-[#526B62] leading-relaxed">
                  {t("goals.transparency.description")}
                </p>
              </div>
            </div>
          </PageContainer>
        </section>

        {/* CIRCULAR ECONOMY & 6 UN SDG GOALS */}
        <SustainabilitySection />
      </main>

      <SiteFooter />
    </>
  );
}
