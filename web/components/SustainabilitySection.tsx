"use client";

import React from "react";
import {
  Trash2,
  Truck,
  Factory,
  Recycle,
  Leaf,
  ArrowRight,
  ArrowDown,
  Globe,
  CheckCircle2,
  Building2,
  Droplets,
  Handshake,
  TrendingUp,
} from "lucide-react";
import { ScrollAnimation } from "@/components/animations/ScrollAnimation";
import { PageContainer } from "@/components/PageContainer";
import { useLocale, useTranslations } from "next-intl";

export function SustainabilitySection() {
  const t = useTranslations("about");
  const locale = useLocale();
  const isBn = locale === "bn";

  const sdgCards = [
    {
      code: "SDG 8",
      color: "#A21942",
      bgTint: "from-[#FDF2F5] to-[#FFFFFF]",
      borderTint: "border-[#F3D0DB]",
      icon: TrendingUp,
      title: t("sdgs.sdg8.title"),
      description: t("sdgs.sdg8.description"),
      metric: isBn
        ? "ভেরিফায়েড ফেরিওয়ালা ও সংগ্রাহকদের ন্যায্য বাজার দর ও ডিজিটাল পেমেন্ট"
        : "Formalized livelihoods, digital payouts & fair trade rates for local collectors",
    },
    {
      code: "SDG 11",
      color: "#D97706",
      bgTint: "from-[#FFFBEB] to-[#FFFFFF]",
      borderTint: "border-[#FDE68A]",
      icon: Building2,
      title: t("sdgs.sdg11.title"),
      description: t("sdgs.sdg11.description"),
      metric: isBn
        ? "ডিএনসিসি ও ডিএসসিসি ওয়ার্ডভিত্তিক বর্জ্য ডাইভারশন ও হটস্পট ট্র্যাকিং"
        : "Ward-level municipal waste diversion & Solid Waste Rules 2021 compliance",
    },
    {
      code: "SDG 12",
      color: "#B45309",
      bgTint: "from-[#FEFCE8] to-[#FFFFFF]",
      borderTint: "border-[#FDE047]",
      icon: Recycle,
      title: t("sdgs.sdg12.title"),
      description: t("sdgs.sdg12.description"),
      metric: isBn
        ? "উৎসে বর্জ্য পৃথকীকরণ (কাগজ, প্লাস্টিক, ধাতু, ই-বর্জ্য, কাচ) ও ডিলার সাপ্লাই চেইন"
        : "Source-segregated household scrap routed directly into commercial recycling mills",
    },
    {
      code: "SDG 13",
      color: "#15803D",
      bgTint: "from-[#EFF9F4] to-[#FFFFFF]",
      borderTint: "border-[#CBEAD9]",
      icon: Leaf,
      title: isBn ? "জলবায়ু কার্যক্রম (Climate Action)" : "Climate Action",
      description: isBn
        ? "ল্যান্ডফিলে মিথেন গ্যাস নিঃসরণ রোধ এবং পুনর্ব্যবহারের মাধ্যমে কার্বন ফুটপ্রিন্ট হ্রাস।"
        : "Preventing landfill methane emissions and quantifying avoided CO₂ across every verified pickup.",
      metric: isBn
        ? "প্রতি কেজি রিসাইক্লিংয়ে ১.৬৫ কেজি CO₂ নিঃসরণ হ্রাস"
        : "1.65 kg avoided CO₂ tracked per kg of recycled material",
    },
    {
      code: "SDG 14",
      color: "#0284C7",
      bgTint: "from-[#F0F9FF] to-[#FFFFFF]",
      borderTint: "border-[#BAE6FD]",
      icon: Droplets,
      title: isBn ? "জলজ জীবন রক্ষা (Life Below Water)" : "Life Below Water",
      description: isBn
        ? "বুড়িগঙ্গা, তুরাগ ও বঙ্গোপসাগরে প্লাস্টিক বোতল ও পলিথিন দূষণ রোধে ঘরের দরজা থেকেই প্লাস্টিক সংগ্রহ।"
        : "Intercepting PET and HDPE plastics at household source before they enter Dhaka's canals, rivers, and the Bay of Bengal.",
      metric: isBn
        ? "প্লাস্টিক ও পলিথিন নদী-নালায় যাওয়ার আগেই রিসাইক্লিং"
        : "Zero-leakage plastic recovery from urban households",
    },
    {
      code: "SDG 17",
      color: "#1E40AF",
      bgTint: "from-[#EFF6FF] to-[#FFFFFF]",
      borderTint: "border-[#BFDBFE]",
      icon: Handshake,
      title: isBn ? "লক্ষ্য অর্জনে অংশীদারিত্ব (Partnerships)" : "Partnerships for the Goals",
      description: isBn
        ? "পরিবার, ভাঙ্গারি সংগ্রাহক, রিসাইক্লিং কারখানা এবং সিটি কর্পোরেশনের সমন্বিত চার-স্তরের ইকোসিস্টেম।"
        : "Uniting households, informal scrap collectors, commercial recyclers, and city corporations on one verifiable ledger.",
      metric: isBn
        ? "৫টি সংযুক্ত পোর্টাল: সিটিজেন, কালেক্টর, ডিলার, গভর্নমেন্ট ও অ্যাডমিন"
        : "Multi-stakeholder circularity across 5 connected portals",
    },
  ];

  return (
    <section className="py-16 md:py-20 lg:py-24 bg-white relative overflow-hidden">
      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto relative z-10">
        {/* Part 1: Circular Economy Flow */}
        <ScrollAnimation type="fade-up" className="mb-14">
          <div className="rounded-3xl border border-[#CBEAD9] bg-gradient-to-br from-[#FFFFFF] via-[#F4FBF7] to-[#E2F5EC] p-6 sm:p-8 md:p-10 shadow-sm">
            <div className="text-center max-w-2xl mx-auto mb-8">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B6E2CC] bg-white/90 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#147D64] mb-3">
                <Recycle className="h-3.5 w-3.5" />
                <span>{isBn ? "বৃত্তাকার অর্থনীতি" : "Closed-Loop Traceability"}</span>
              </span>
              <h3 className="font-heading text-2xl md:text-3xl font-bold text-[#152822]">
                {t("circularEconomy.title")}
              </h3>
            </div>

            <div className="flex flex-col lg:flex-row items-center justify-between gap-4 lg:gap-2 max-w-5xl mx-auto">
              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-[#CBEAD9] flex items-center justify-center text-[#147D64] mb-3 relative z-10">
                  <Trash2 size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#152822]">{t("circularEconomy.steps.waste")}</span>
              </div>

              <ArrowRight className="hidden lg:block text-[#147D64]/50 shrink-0" />
              <ArrowDown className="block lg:hidden text-[#147D64]/50 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-[#CBEAD9] flex items-center justify-center text-[#147D64] mb-3 relative z-10">
                  <Truck size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#152822]">{t("circularEconomy.steps.collection")}</span>
              </div>

              <ArrowRight className="hidden lg:block text-[#147D64]/50 shrink-0" />
              <ArrowDown className="block lg:hidden text-[#147D64]/50 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-[#CBEAD9] flex items-center justify-center text-[#147D64] mb-3 relative z-10">
                  <Factory size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#152822]">{t("circularEconomy.steps.processing")}</span>
              </div>

              <ArrowRight className="hidden lg:block text-[#147D64]/50 shrink-0" />
              <ArrowDown className="block lg:hidden text-[#147D64]/50 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-white shadow-sm border border-[#CBEAD9] flex items-center justify-center text-[#147D64] mb-3 relative z-10">
                  <Recycle size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#152822]">{t("circularEconomy.steps.recovery")}</span>
              </div>

              <ArrowRight className="hidden lg:block text-[#147D64]/50 shrink-0" />
              <ArrowDown className="block lg:hidden text-[#147D64]/50 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[140px] w-full">
                <div className="w-14 h-14 rounded-2xl bg-[#147D64] shadow-md border border-[#147D64] flex items-center justify-center text-white mb-3 relative z-10">
                  <Leaf size={24} />
                </div>
                <span className="text-[14px] font-bold text-[#147D64] leading-tight whitespace-pre-line">
                  {t("circularEconomy.steps.resourcesReenter")}
                </span>
              </div>
            </div>

            <p className="text-center text-[#526B62] mt-8 max-w-2xl mx-auto text-[14px] md:text-[15px] border-t border-[#CBEAD9]/70 pt-5">
              {t("circularEconomy.subtitle")}
            </p>
          </div>
        </ScrollAnimation>

        {/* Part 2: UN Sustainable Development Goals (6 Connected SDGs) */}
        <ScrollAnimation type="fade-up">
          <div className="text-center max-w-3xl mx-auto mb-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B6E2CC] bg-[#EFF9F4] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#147D64] mb-3">
              <Globe className="h-3.5 w-3.5" />
              <span>{isBn ? "জাতিসংঘের টেকসই উন্নয়ন লক্ষ্যমাত্রা (UN SDGs)" : "UN Sustainable Development Goals"}</span>
            </span>
            <h3 className="font-heading text-2xl md:text-3xl font-bold text-[#152822] mb-2">
              {t("sdgs.title")}
            </h3>
            <p className="text-[15px] text-[#526B62]">
              {t("sdgs.subtitle")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sdgCards.map((sdg) => {
              const IconComp = sdg.icon;
              return (
                <div
                  key={sdg.code}
                  className={`rounded-3xl bg-gradient-to-br ${sdg.bgTint} p-6 border ${sdg.borderTint} shadow-sm flex flex-col justify-between gap-4 transition-all hover:-translate-y-0.5 hover:shadow-md`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <span
                        className="inline-flex items-center rounded-full px-3.5 py-1 text-[12px] font-extrabold tracking-wider text-white shadow-sm"
                        style={{ backgroundColor: sdg.color }}
                      >
                        {sdg.code}
                      </span>
                      <span
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm border border-black/5"
                        style={{ color: sdg.color }}
                      >
                        <IconComp className="h-5 w-5" />
                      </span>
                    </div>
                    <h4 className="font-heading font-bold text-[#152822] mb-2 text-[17px] leading-snug">
                      {sdg.title}
                    </h4>
                    <p className="text-[14px] text-[#526B62] leading-relaxed">
                      {sdg.description}
                    </p>
                  </div>

                  <div className="flex items-start gap-2 rounded-2xl bg-white/90 border border-black/5 px-3.5 py-2.5 text-[12px] font-semibold text-[#152822]">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#147D64]" />
                    <span>{sdg.metric}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollAnimation>
      </PageContainer>
    </section>
  );
}
