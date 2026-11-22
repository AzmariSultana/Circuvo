import Image from "next/image";
import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { PageContainer } from "@/components/PageContainer";
import { Button } from "@/components/Button";
import {
  UserCircle2,
  MapPin,
  Package,
  ScanLine,
  Gift,
  Map,
  Truck,
  Route,
  BarChart3,
  Star,
  Building2,
  Landmark,
  CheckCircle2,
  Scale,
  FileCheck2,
  ShieldCheck,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { landingType } from "@/components/landingType";
import { localizedMetadata } from "@/lib/pageMeta";

export const generateMetadata = localizedMetadata(
  {
    en: { title: "Solutions", description: "Circuvo for households, scrap collectors, commercial recyclers, and municipal authorities." },
    bn: { title: "সমাধান", description: "পরিবার, ভাঙারি কালেক্টর, বাণিজ্যিক রিসাইক্লার ও পৌর কর্তৃপক্ষের জন্য সার্কুভো।" },
  },
);

export default async function SolutionsPage() {
  const t = await getTranslations("solutions");

  return (
    <>
      <SiteNavBar />
      <main className="flex flex-col min-h-screen bg-[#F8FAF9]">
        {/* HERO: text on the left, the collector illustration large on the right (no audience
            list here: the four portal cards right below already introduce each audience). */}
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

              {/* No card: the illustration's light backdrop multiplies into the section gradient and its
                  edges fade out, so the truck and skyline sit inside the hero rather than on top of it. */}
              <div className="relative lg:-mr-8">
                <Image
                  src="/images/collector-logistics-banner.png"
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

        {/* FOUR PORTALS: identical structure for balance. One brand colour, a short one-line
            title, one summary line and exactly three features each, every one of them real. */}
        <section className="pt-14 md:pt-20 pb-6 md:pb-8 bg-[#F8FAF9]">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-6">
              {([
                { id: "households", icon: UserCircle2, features: [["photo", ScanLine], ["pickup", MapPin], ["points", Gift]] },
                { id: "collectors", icon: Truck, features: [["route", Route], ["earnings", BarChart3], ["verified", ShieldCheck]] },
                { id: "recyclers", icon: Building2, features: [["rates", Scale], ["weights", FileCheck2], ["stock", Package]] },
                { id: "authorities", icon: Landmark, features: [["handovers", ShieldCheck], ["hotspots", Map], ["reports", FileCheck2]] },
              ] as const).map(({ id, icon: CardIcon, features }) => (
                <div
                  key={id}
                  id={id}
                  className="scroll-mt-24 flex flex-col rounded-3xl border border-neutral-200/80 bg-white p-6 sm:p-8 shadow-[0_2px_10px_-4px_rgba(13,87,71,0.08)]"
                >
                  <div className="flex items-center gap-4">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-700 ring-1 ring-primary-100">
                      <CardIcon size={24} />
                    </span>
                    <h3 className={landingType.sectionTitle}>{t(`portals.${id}.title`)}</h3>
                  </div>
                  <p className={`mt-3 ${landingType.sectionSubtitle}`}>{t(`portals.${id}.summary`)}</p>

                  <ul className="mt-6 divide-y divide-neutral-100 border-t border-neutral-100">
                    {features.map(([key, FeatureIcon]) => (
                      <li key={key} className="flex gap-3.5 py-4 last:pb-0">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
                          <FeatureIcon size={18} />
                        </span>
                        <div className="min-w-0">
                          <h4 className={landingType.itemTitle}>{t(`portals.${id}.features.${key}.title`)}</h4>
                          <p className={`mt-0.5 ${landingType.itemBody}`}>{t(`portals.${id}.features.${key}.body`)}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </PageContainer>
        </section>

        {/* CLOSING CARD: same look as the homepage's closing card, sitting right under the portal
            cards (no empty band). Sign-up asks for the role, so one button serves every audience;
            the second path is for organisations that want to talk first. */}
        <section className="pb-14 md:pb-20 bg-[#F8FAF9]">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="relative overflow-hidden rounded-3xl border border-primary-100 bg-gradient-to-br from-primary-50 via-[#F4FBF7] to-white px-6 py-10 sm:px-12 sm:py-12">
              <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-primary-100/70 blur-3xl" />
              <div className="relative flex flex-col items-center gap-8 text-center md:flex-row md:text-left">
                <div className="relative h-28 w-28 shrink-0 sm:h-36 sm:w-36">
                  <Image src="/images/circuvo-bin.png" alt="" fill sizes="144px" className="object-contain" />
                </div>
                <div className="flex-1">
                  <h2 className={`mb-2 text-balance ${landingType.sectionTitle}`}>{t("cta.heading")}</h2>
                  <p className={`max-w-2xl text-pretty ${landingType.sectionSubtitle}`}>{t("cta.description")}</p>
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center md:justify-start">
                    <Button size="lg" href="/signup" className="whitespace-nowrap bg-primary-600 hover:bg-primary-700 text-white rounded-[12px] !px-8 h-[52px] !text-[15px] font-semibold border-none shadow-sm">
                      {t("cta.button")}
                    </Button>
                    <Button size="lg" variant="secondary" href="/contact" className="whitespace-nowrap rounded-[12px] !px-8 h-[52px] border border-primary-600/30 text-primary-700 !text-[15px] font-semibold bg-white hover:bg-primary-50 shadow-none">
                      {t("cta.secondary")}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </PageContainer>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
