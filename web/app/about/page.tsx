import Image from "next/image";
import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { PageContainer } from "@/components/PageContainer";
import { SustainabilitySection } from "@/components/SustainabilitySection";
import { BangladeshMapArtwork } from "@/components/illustrations/EcoIllustrations";
import { Leaf, Users, ShieldCheck, Target, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Metadata } from "next";
import { landingType } from "@/components/landingType";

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
        {/* HERO: same layout as the Solutions hero. Text on the left; the recycling illustration on
            the right, blended into the gradient (multiply) with all four edges faded, no card. */}
        <section className="relative overflow-hidden min-h-[calc(100svh-73px)] flex flex-col justify-center py-8 sm:py-12 bg-gradient-to-br from-white via-[#F2FAF6] to-[#E3F4EB] border-b border-[#DFECE5]">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-primary-100/60 blur-3xl" />
          <PageContainer className="relative px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-8 lg:gap-14 items-center">
              <div className="flex flex-col items-start text-left">
                <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white/80 px-3 py-1 text-[12px] font-semibold text-primary-800">
                  <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary-500" />
                  {t("hero.badge")}
                </span>
                <h1 className={`mb-4 text-balance ${landingType.pageTitle}`}>
                  {t.rich("hero.headline", {
                    highlight: (chunks) => <span className="text-primary-700 sm:whitespace-nowrap">{chunks}</span>,
                  })}
                </h1>
                <p className={`max-w-xl text-pretty ${landingType.pageIntro}`}>
                  {t("hero.description")}
                </p>
              </div>

              <div className="relative lg:-mr-8">
                <Image
                  src="/images/recycling-hero-banner.png"
                  alt={t("hero.imageAlt")}
                  width={1376}
                  height={768}
                  priority
                  sizes="(max-width: 1024px) 100vw, 680px"
                  className="h-auto w-full mix-blend-multiply [mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent),linear-gradient(to_bottom,transparent,black_16%,black_82%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent),linear-gradient(to_bottom,transparent,black_16%,black_82%,transparent)] [mask-composite:intersect] [-webkit-mask-composite:source-in]"
                />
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
                  <h2 className={`mb-3 ${landingType.itemTitle}`}>
                    {t("mission.title")}
                  </h2>
                  <p className={landingType.itemBody}>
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
                  <h2 className={`mb-3 ${landingType.itemTitle}`}>
                    {t("vision.title")}
                  </h2>
                  <p className={landingType.itemBody}>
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
              <h2 className={`mb-3 ${landingType.sectionTitle}`}>
                {t("goals.title")}
              </h2>
              <p className={`max-w-2xl mx-auto ${landingType.sectionSubtitle}`}>
                {t("goals.subtitle")}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-3xl bg-gradient-to-b from-[#FFFFFF] to-[#F2FAF6] p-6 border border-[#DFECE5] shadow-sm hover:shadow-md transition-all">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center mb-5 shadow-sm">
                  <Leaf size={22} />
                </div>
                <h3 className={`mb-2 ${landingType.itemTitle}`}>
                  {t("goals.carbon.title")}
                </h3>
                <p className={landingType.itemBody}>
                  {t("goals.carbon.description")}
                </p>
              </div>

              <div className="rounded-3xl bg-gradient-to-b from-[#FFFFFF] to-[#F2FAF6] p-6 border border-[#DFECE5] shadow-sm hover:shadow-md transition-all">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center mb-5 shadow-sm">
                  <Users size={22} />
                </div>
                <h3 className={`mb-2 ${landingType.itemTitle}`}>
                  {t("goals.collectors.title")}
                </h3>
                <p className={landingType.itemBody}>
                  {t("goals.collectors.description")}
                </p>
              </div>

              <div className="rounded-3xl bg-gradient-to-b from-[#FFFFFF] to-[#F2FAF6] p-6 border border-[#DFECE5] shadow-sm hover:shadow-md transition-all">
                <div className="w-12 h-12 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center mb-5 shadow-sm">
                  <ShieldCheck size={22} />
                </div>
                <h3 className={`mb-2 ${landingType.itemTitle}`}>
                  {t("goals.transparency.title")}
                </h3>
                <p className={landingType.itemBody}>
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
