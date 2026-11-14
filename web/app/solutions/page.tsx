import { SiteNavBar } from "@/components/SiteNavBar";
import { SiteFooter } from "@/components/SiteFooter";
import { PageContainer } from "@/components/PageContainer";
import { Button } from "@/components/Button";
import { BangladeshMapArtwork, RecyclingHeroArtwork } from "@/components/illustrations/EcoIllustrations";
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
  Sparkles,
  Scale,
  FileCheck2,
  ShieldCheck,
} from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { Metadata } from "next";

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
                <div className="rounded-3xl border border-[#CBEAD9] bg-white/85 p-4 shadow-sm flex items-center gap-4">
                  <RecyclingHeroArtwork className="h-32 w-40 sm:h-36 sm:w-48" />
                  <BangladeshMapArtwork className="hidden sm:block h-28 w-28" />
                </div>
              </div>
            </div>
          </PageContainer>
        </section>

        {/* 4-PORTAL SOLUTIONS GRID */}
        <section className="py-14 md:py-18 lg:py-20 bg-[#F8FAF9] border-b border-[#DFECE5]">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {/* Card 1: Households */}
              <div className="rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#F7FCF9] to-[#E6F6EE] p-7 sm:p-8 shadow-sm border border-[#CBEAD9] flex flex-col h-full">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center shadow-sm">
                    <UserCircle2 size={28} />
                  </div>
                  <span className="rounded-full bg-white border border-[#CBEAD9] px-3.5 py-1 text-[12px] font-bold text-[#147D64]">
                    {isBn ? "হোম ও সিটিজেন পোর্টাল" : "Household Portal"}
                  </span>
                </div>
                <h3 className="font-heading text-xl md:text-2xl font-bold text-[#152822] mb-2 tracking-tight">
                  {t("individuals.title")}
                </h3>
                <p className="text-[15px] text-[#526B62] leading-relaxed mb-6">
                  {t("individuals.description")}
                </p>
                <ul className="space-y-4 mt-auto">
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <ScanLine className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {t("individuals.features.aiRecognition.title")}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
                        {t("individuals.features.aiRecognition.description")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <Map className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {t("individuals.features.smartPickup.title")}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
                        {t("individuals.features.smartPickup.description")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <Gift className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {t("individuals.features.greenRewards.title")}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
                        {t("individuals.features.greenRewards.description")}
                      </p>
                    </div>
                  </li>
                </ul>
              </div>

              {/* Card 2: Collectors */}
              <div className="rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#F7FCF9] to-[#E6F6EE] p-7 sm:p-8 shadow-sm border border-[#CBEAD9] flex flex-col h-full">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#CBEAD9] text-[#147D64] flex items-center justify-center shadow-sm">
                    <Truck size={28} />
                  </div>
                  <span className="rounded-full bg-white border border-[#CBEAD9] px-3.5 py-1 text-[12px] font-bold text-[#147D64]">
                    {isBn ? "কালেক্টর পোর্টাল" : "Collector Portal"}
                  </span>
                </div>
                <h3 className="font-heading text-xl md:text-2xl font-bold text-[#152822] mb-2 tracking-tight">
                  {t("collectors.title")}
                </h3>
                <p className="text-[15px] text-[#526B62] leading-relaxed mb-6">
                  {t("collectors.description")}
                </p>
                <ul className="space-y-4 mt-auto">
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <Route className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {t("collectors.features.routeOptimization.title")}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
                        {t("collectors.features.routeOptimization.description")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <BarChart3 className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {t("collectors.features.earningsTracker.title")}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
                        {t("collectors.features.earningsTracker.description")}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#DFECE5] p-3.5">
                    <Star className="text-[#147D64] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {t("collectors.features.verifiedStatus.title")}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
                        {t("collectors.features.verifiedStatus.description")}
                      </p>
                    </div>
                  </li>
                </ul>
              </div>

              {/* Card 3: Commercial Recyclers & Scrap Dealers */}
              <div className="rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#F5F9FF] to-[#EBF3FF] p-7 sm:p-8 shadow-sm border border-[#D4E3FC] flex flex-col h-full">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#D4E3FC] text-[#2563EB] flex items-center justify-center shadow-sm">
                    <Building2 size={28} />
                  </div>
                  <span className="rounded-full bg-white border border-[#D4E3FC] px-3.5 py-1 text-[12px] font-bold text-[#2563EB]">
                    {isBn ? "ডিলার ও রিসাইক্লার পোর্টাল" : "Dealer & Recycler Portal"}
                  </span>
                </div>
                <h3 className="font-heading text-xl md:text-2xl font-bold text-[#152822] mb-2 tracking-tight">
                  {isBn ? "রিসাইক্লিং কারখানা ও পাইকারি ডিলার" : "Commercial Recyclers & Scrap Dealers"}
                </h3>
                <p className="text-[15px] text-[#526B62] leading-relaxed mb-6">
                  {isBn
                    ? "যাচাইকৃত সংগ্রাহকদের কাছ থেকে সরাসরি বাছাইকৃত স্ক্র্যাপ কিনুন, লাইভ বাজার দর প্রকাশ করুন এবং ডিজিটাল রশিদ ইস্যু করুন।"
                    : "Source clean, pre-segregated materials directly from verified field collectors with transparent per-kg pricing and automated stock ledgers."}
                </p>
                <ul className="space-y-4 mt-auto">
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#D4E3FC] p-3.5">
                    <Scale className="text-[#2563EB] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {isBn ? "লাইভ ক্রয় দর ও ইনভেন্টরি ম্যাচিং" : "Live Buying Rates & Supply Matching"}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
                        {isBn
                          ? "কাগজ, প্লাস্টিক, ধাতু ও ই-বর্জ্যের প্রতি কেজি দর প্রকাশ করুন এবং সংগ্রাহকদের স্টকের সাথে তাৎক্ষণিক ম্যাচিং পান।"
                          : "Publish real-time per-kg buying rates by category and browse available collector stock across your service zones."}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#D4E3FC] p-3.5">
                    <FileCheck2 className="text-[#2563EB] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {isBn ? "দ্বিপাক্ষিক ওজন যাচাই ও ট্রেড রশিদ" : "Verified Weight Settlement & Trade Receipts"}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
                        {isBn
                          ? "প্রতিটি লেনদেনে প্রকৃত ওজন যাচাই, স্বয়ংক্রিয় স্টক সমন্বয় এবং অডিটযোগ্য ডিজিটাল রশিদ।"
                          : "Confirm delivered weights, automatically deduct collector inventory, and generate auditable B2B trade receipts."}
                      </p>
                    </div>
                  </li>
                </ul>
              </div>

              {/* Card 4: Municipal Authorities (DNCC / DSCC) */}
              <div className="rounded-3xl bg-gradient-to-br from-[#FFFFFF] via-[#FBF7FF] to-[#F3EBFF] p-7 sm:p-8 shadow-sm border border-[#E4D4FC] flex flex-col h-full">
                <div className="flex items-center justify-between gap-3 mb-5">
                  <div className="w-14 h-14 rounded-2xl bg-white border border-[#E4D4FC] text-[#7C3AED] flex items-center justify-center shadow-sm">
                    <Landmark size={28} />
                  </div>
                  <span className="rounded-full bg-white border border-[#E4D4FC] px-3.5 py-1 text-[12px] font-bold text-[#7C3AED]">
                    {isBn ? "সিটি কর্পোরেশন পোর্টাল" : "Government & Municipal Portal"}
                  </span>
                </div>
                <h3 className="font-heading text-xl md:text-2xl font-bold text-[#152822] mb-2 tracking-tight">
                  {isBn ? "সিটি কর্পোরেশন ও পৌর কর্তৃপক্ষ (DNCC / DSCC)" : "Municipal Authorities & City Corporations"}
                </h3>
                <p className="text-[15px] text-[#526B62] leading-relaxed mb-6">
                  {isBn
                    ? "কঠিন বর্জ্য ব্যবস্থাপনা বিধিমালা ২০২১ অনুযায়ী ওয়ার্ডভিত্তিক রিসাইক্লিং, কালেকশন প্রোগ্রাম এবং হ্যান্ডওভার চেইন মনিটর করুন।"
                    : "Monitor city-wide waste diversion, ward hotspots, municipal collection programs, and Solid Waste Management Rules 2021 compliance."}
                </p>
                <ul className="space-y-4 mt-auto">
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#E4D4FC] p-3.5">
                    <ShieldCheck className="text-[#7C3AED] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {isBn ? "হ্যান্ডওভার চেইন ও হটস্পট অ্যানালিটিক্স" : "Handover Chain & Ward Hotspot Analytics"}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
                        {isBn
                          ? "সংগ্রাহকদের জমা দেওয়া বর্জ্য যাচাই করুন এবং কোন এলাকায় কোন ধরনের স্ক্র্যাপ বেশি তৈরি হচ্ছে তা রিয়েল-টাইমে দেখুন।"
                          : "Verify material handovers at STS/recycling centers and track category-level waste generation across every zone."}
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3 rounded-2xl bg-white/90 border border-[#E4D4FC] p-3.5">
                    <CheckCircle2 className="text-[#7C3AED] shrink-0 mt-0.5" size={20} />
                    <div>
                      <h4 className="font-heading text-[15px] font-bold text-[#152822]">
                        {isBn ? "UN SDG ও সরকারি কমপ্লায়েন্স রিপোর্ট" : "UN SDG & Regulatory Compliance Reporting"}
                      </h4>
                      <p className="text-[#526B62] text-[13px] mt-0.5 leading-relaxed">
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
            <h2 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-[#152822] mb-3 tracking-tight leading-tight">
              {t("cta.heading")}
            </h2>
            <p className="font-body text-[15px] md:text-base text-[#526B62] max-w-xl mx-auto mb-8 leading-relaxed">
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
