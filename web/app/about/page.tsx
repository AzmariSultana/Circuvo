import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { PageContainer } from "@/components/PageContainer";
import { SustainabilitySection } from "@/components/SustainabilitySection";
import { DoorstepWeighingArtwork } from "@/components/illustrations/DoorstepWeighingArtwork";
import { Leaf, Users, ShieldCheck, Target, Eye } from "lucide-react";
import { useTranslations } from "next-intl";
import { landingType } from "@/components/landingType";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "About", description: "How Circuvo connects households, collectors, commercial recyclers, and city corporations across Bangladesh." },
    bn: { title: "আমাদের সম্পর্কে", description: "সার্কুভো কীভাবে সারা বাংলাদেশে পরিবার, কালেক্টর, বাণিজ্যিক রিসাইক্লার ও সিটি কর্পোরেশনকে যুক্ত করে।" },
  },
);

export default function AboutPage() {
  const t = useTranslations("about");

  return (
    <>
      <SiteNavBar />
      <main className="flex flex-col min-h-screen bg-[#F8FAF9] pb-16">
        {/* HERO: same layout as the Solutions hero. Text on the left; on the right, a Dhaka doorstep scene
            (a household, a bhangari collector weighing scrap, his cycle van), drawn as SVG on a transparent background. */}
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
                <DoorstepWeighingArtwork label={t("hero.imageAlt")} className="h-auto w-full" />
              </div>
            </div>
          </PageContainer>
        </section>

        {/* MISSION & VISION */}
        <section className="py-12 md:py-16 bg-[#F8FAF9] border-b border-[#DFECE5]">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            {/* Mission and vision: one matching pair in the brand style, nothing behind the text. */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
              {([
                { key: "mission", icon: Target },
                { key: "vision", icon: Eye },
              ] as const).map(({ key, icon: CardIcon }) => (
                <div
                  key={key}
                  className="relative overflow-hidden rounded-3xl bg-white p-6 md:p-8 ring-1 ring-primary-100 shadow-[0_16px_40px_-24px_rgba(13,87,71,0.4)]"
                >
                  <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-primary-100/60 blur-2xl" />
                  <div className="relative flex items-center gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-[0_8px_18px_-8px_rgba(20,125,100,0.7)]">
                      <CardIcon size={22} />
                    </span>
                    <h2 className={landingType.itemTitle}>{t(`${key}.title`)}</h2>
                  </div>
                  <p className={`relative mt-4 text-pretty ${landingType.sectionSubtitle}`}>{t(`${key}.description`)}</p>
                </div>
              ))}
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

            {/* Same card style as mission and vision above: icon tile beside the title, equal heights. */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
              {([
                { key: "carbon", icon: Leaf },
                { key: "collectors", icon: Users },
                { key: "transparency", icon: ShieldCheck },
              ] as const).map(({ key, icon: GoalIcon }) => (
                <div
                  key={key}
                  className="relative overflow-hidden rounded-3xl bg-white p-6 ring-1 ring-primary-100 shadow-[0_16px_40px_-24px_rgba(13,87,71,0.4)]"
                >
                  <div aria-hidden className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full bg-primary-100/60 blur-2xl" />
                  <div className="relative flex items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-[0_8px_18px_-8px_rgba(20,125,100,0.7)]">
                      <GoalIcon size={20} />
                    </span>
                    <h3 className={landingType.itemTitle}>{t(`goals.${key}.title`)}</h3>
                  </div>
                  <p className={`relative mt-3.5 text-pretty ${landingType.itemBody}`}>{t(`goals.${key}.description`)}</p>
                </div>
              ))}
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
