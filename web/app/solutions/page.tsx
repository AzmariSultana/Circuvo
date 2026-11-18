import Image from "next/image";
import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { PageContainer } from "@/components/PageContainer";
import { Button } from "@/components/Button";
import {
  UserCircle2,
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
import { getLocale, getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { landingType } from "@/components/landingType";

export const metadata: Metadata = {
  title: "Solutions",
  description: "Circuvo for households, scrap collectors, commercial recyclers, and municipal authorities.",
};

export default async function SolutionsPage() {
  const t = await getTranslations("solutions");
  const isBn = (await getLocale()) === "bn";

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
                    highlight: (chunks) => <span className="text-primary-700">{chunks}</span>,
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

        {/* 4-PORTAL SOLUTIONS GRID */}
        <section className="py-14 md:py-18 lg:py-20 bg-[#F8FAF9] border-b border-[#DFECE5]">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {/* Card 1: Households */}
              <div id="households" className="scroll-mt-24 rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#F7FCF9] to-[#E6F6EE] p-7 sm:p-8 shadow-sm border border-[#CBEAD9] flex flex-col h-full">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center shadow-sm">
                    <UserCircle2 size={28} />
                  </div>
                  <span className="rounded-full bg-white border border-[#CBEAD9] px-3.5 py-1 text-[12px] font-bold text-[#147D64]">
                    {isBn ? "হোম ও সিটিজেন পোর্টাল" : "Household Portal"}
                  </span>
                </div>
                <h3 className={`mb-2 ${landingType.sectionTitle}`}>
                  {t("individuals.title")}
                </h3>
                <p className={`mb-6 ${landingType.sectionSubtitle}`}>
                  {t("individuals.description")}
                </p>
                <ul className="space-y-4 mt-auto">
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <ScanLine className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {t("individuals.features.aiRecognition.title")}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {t("individuals.features.aiRecognition.description")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <Map className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {t("individuals.features.smartPickup.title")}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {t("individuals.features.smartPickup.description")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <Gift className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {t("individuals.features.greenRewards.title")}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {t("individuals.features.greenRewards.description")}
                      </p>
                    </div>
                  </li>
                </ul>
              </div>

              {/* Card 2: Collectors */}
              <div id="collectors" className="scroll-mt-24 rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#F7FCF9] to-[#E6F6EE] p-7 sm:p-8 shadow-sm border border-[#CBEAD9] flex flex-col h-full">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center shadow-sm">
                    <Truck size={28} />
                  </div>
                  <span className="rounded-full bg-white border border-[#CBEAD9] px-3.5 py-1 text-[12px] font-bold text-[#147D64]">
                    {isBn ? "কালেক্টর পোর্টাল" : "Collector Portal"}
                  </span>
                </div>
                <h3 className={`mb-2 ${landingType.sectionTitle}`}>
                  {t("collectors.title")}
                </h3>
                <p className={`mb-6 ${landingType.sectionSubtitle}`}>
                  {t("collectors.description")}
                </p>
                <ul className="space-y-4 mt-auto">
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <Route className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {t("collectors.features.routeOptimization.title")}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {t("collectors.features.routeOptimization.description")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <BarChart3 className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {t("collectors.features.earningsTracker.title")}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {t("collectors.features.earningsTracker.description")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <Star className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {t("collectors.features.verifiedStatus.title")}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {t("collectors.features.verifiedStatus.description")}
                      </p>
                    </div>
                  </li>
                </ul>
              </div>

              {/* Card 3: Commercial Recyclers & Scrap Dealers */}
              <div id="recyclers" className="scroll-mt-24 rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#F5F9FF] to-[#EBF3FF] p-7 sm:p-8 shadow-sm border border-[#D4E3FC] flex flex-col h-full">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#D4E3FC] text-[#2563EB] flex items-center justify-center shadow-sm">
                    <Building2 size={28} />
                  </div>
                  <span className="rounded-full bg-white border border-[#D4E3FC] px-3.5 py-1 text-[12px] font-bold text-[#2563EB]">
                    {isBn ? "ডিলার ও রিসাইক্লার পোর্টাল" : "Dealer & Recycler Portal"}
                  </span>
                </div>
                <h3 className={`mb-2 ${landingType.sectionTitle}`}>
                  {isBn ? "রিসাইক্লিং কারখানা ও পাইকারি ডিলার" : "Commercial Recyclers & Scrap Dealers"}
                </h3>
                <p className={`mb-6 ${landingType.sectionSubtitle}`}>
                  {isBn
                    ? "যাচাইকৃত সংগ্রাহকদের কাছ থেকে সরাসরি বাছাইকৃত স্ক্র্যাপ কিনুন, লাইভ বাজার দর প্রকাশ করুন এবং ডিজিটাল রশিদ ইস্যু করুন।"
                    : "Source clean, pre-segregated materials directly from verified field collectors with transparent per-kg pricing and automated stock ledgers."}
                </p>
                <ul className="space-y-4 mt-auto">
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#D4E3FC] p-3.5">
                    <Scale className="text-[#2563EB] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {isBn ? "লাইভ ক্রয় দর ও ইনভেন্টরি ম্যাচিং" : "Live Buying Rates & Supply Matching"}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {isBn
                          ? "কাগজ, প্লাস্টিক, ধাতু ও ই-বর্জ্যের প্রতি কেজি দর প্রকাশ করুন এবং সংগ্রাহকদের স্টকের সাথে তাৎক্ষণিক ম্যাচিং পান।"
                          : "Publish real-time per-kg buying rates by category and browse available collector stock across your service zones."}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#D4E3FC] p-3.5">
                    <FileCheck2 className="text-[#2563EB] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {isBn ? "দ্বিপাক্ষিক ওজন যাচাই ও ট্রেড রশিদ" : "Verified Weight Settlement & Trade Receipts"}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {isBn
                          ? "প্রতিটি লেনদেনে প্রকৃত ওজন যাচাই, স্বয়ংক্রিয় স্টক সমন্বয় এবং অডিটযোগ্য ডিজিটাল রশিদ।"
                          : "Confirm delivered weights, automatically deduct collector inventory, and generate auditable B2B trade receipts."}
                      </p>
                    </div>
                  </li>
                </ul>
              </div>

              {/* Card 4: Municipal Authorities (DNCC / DSCC) */}
              <div id="authorities" className="scroll-mt-24 rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#FBF7FF] to-[#F3EBFF] p-7 sm:p-8 shadow-sm border border-[#E4D4FC] flex flex-col h-full">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#E4D4FC] text-[#7C3AED] flex items-center justify-center shadow-sm">
                    <Landmark size={28} />
                  </div>
                  <span className="rounded-full bg-white border border-[#E4D4FC] px-3.5 py-1 text-[12px] font-bold text-[#7C3AED]">
                    {isBn ? "সিটি কর্পোরেশন পোর্টাল" : "Government & Municipal Portal"}
                  </span>
                </div>
                <h3 className={`mb-2 ${landingType.sectionTitle}`}>
                  {isBn ? "সিটি কর্পোরেশন ও পৌর কর্তৃপক্ষ (DNCC / DSCC)" : "Municipal Authorities & City Corporations"}
                </h3>
                <p className={`mb-6 ${landingType.sectionSubtitle}`}>
                  {isBn
                    ? "কঠিন বর্জ্য ব্যবস্থাপনা বিধিমালা ২০২১ অনুযায়ী ওয়ার্ডভিত্তিক রিসাইক্লিং, কালেকশন প্রোগ্রাম এবং হ্যান্ডওভার চেইন মনিটর করুন।"
                    : "Monitor city-wide waste diversion, ward hotspots, municipal collection programs, and Solid Waste Management Rules 2021 compliance."}
                </p>
                <ul className="space-y-4 mt-auto">
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#E4D4FC] p-3.5">
                    <ShieldCheck className="text-[#7C3AED] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {isBn ? "হ্যান্ডওভার চেইন ও হটস্পট অ্যানালিটিক্স" : "Handover Chain & Ward Hotspot Analytics"}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {isBn
                          ? "সংগ্রাহকদের জমা দেওয়া বর্জ্য যাচাই করুন এবং কোন এলাকায় কোন ধরনের স্ক্র্যাপ বেশি তৈরি হচ্ছে তা রিয়েল-টাইমে দেখুন।"
                          : "Verify material handovers at STS/recycling centers and track category-level waste generation across every zone."}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#E4D4FC] p-3.5">
                    <CheckCircle2 className="text-[#7C3AED] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className={landingType.itemTitle}>
                        {isBn ? "UN SDG ও সরকারি কমপ্লায়েন্স রিপোর্ট" : "UN SDG & Regulatory Compliance Reporting"}
                      </h4>
                      <p className={`mt-0.5 ${landingType.itemBody}`}>
                        {isBn
                          ? "SDG 11, SDG 12 ও SDG 13 লক্ষ্যমাত্রার অগ্রগতি এবং CSV/PDF কমপ্লায়েন্স রিপোর্ট এক ক্লিকেই ডাউনলোড করুন।"
                          : "Export ward-by-ward diversion tables, CO₂ savings, and official compliance reports aligned with UN SDG targets."}
                      </p>
                    </div>
                  </li>
                </ul>
              </div>
            </div>
          </PageContainer>
        </section>

        {/* CTA SECTION */}
        <section className="py-14 md:py-18 bg-white relative overflow-hidden">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-4xl mx-auto text-center relative z-10">
            <h2 className={`mb-3 ${landingType.sectionTitle}`}>
              {t("cta.heading")}
            </h2>
            <p className={`max-w-xl mx-auto mb-8 ${landingType.sectionSubtitle}`}>
              {t("cta.description")}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                size="lg"
                href="/signup?role=USER"
                className="bg-[#147D64] hover:bg-[#0F6550] text-white rounded-full px-7 h-12 font-semibold border-none shadow-sm"
              >
                {t("cta.button")}
              </Button>
              <Button
                size="lg"
                variant="secondary"
                href="/signup?role=DEALER"
                className="rounded-full px-7 h-12 border border-[#CBEAD9] bg-[#EFF9F4] text-[#147D64] hover:bg-[#DCF2E7] font-semibold"
              >
                {isBn ? "ডিলার হিসেবে যোগ দিন" : "Register as Recycler / Dealer"}
              </Button>
            </div>
          </PageContainer>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
