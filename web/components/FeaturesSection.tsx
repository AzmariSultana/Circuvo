"use client";

import React from "react";
import { Camera, ShieldCheck, MapPin, Search, Cpu, CheckCircle2, TrendingUp, Truck, Shield } from "lucide-react";
import { ScrollAnimation } from "@/components/animations/ScrollAnimation";
import { PageContainer } from "@/components/PageContainer";
import { useTranslations } from "next-intl";

export function FeaturesSection() {
  const t = useTranslations("features");
  return (
    <section id="features" className="py-16 md:py-20 lg:py-24 flex flex-col justify-center bg-neutral-50 relative overflow-hidden border-t border-neutral-200">
      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto relative z-10">
        <ScrollAnimation type="fade-up" className="mb-6 md:mb-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-50 border border-primary-100 text-primary-700 text-[14px] font-semibold mb-2">
            <Cpu size={14} />
            {t("badge")}
          </div>
          <h2 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-neutral-900 mb-3 tracking-tight max-w-2xl mx-auto leading-tight">
            {t.rich("heading.title", {
              highlight: (chunks) => (
                <span className="text-primary-700">{chunks}</span>
              ),
            })}
          </h2>
          <p className="font-body text-[15px] md:text-base text-neutral-600 max-w-xl mx-auto leading-relaxed">
            {t("heading.description")}
          </p>
        </ScrollAnimation>

        {/* Feature 1: AI Vision */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-center mb-6 md:mb-10">
          <ScrollAnimation type="fade-in" className="order-2 lg:order-1">
            <div className="relative w-full max-w-sm mx-auto lg:mx-0">
              {/* Dashboard Mockup Card */}
              <div className="bg-white rounded-[24px] shadow-md border border-neutral-200 p-5 relative z-10">
                
                {/* Uploaded Image Representation */}
                <div className="w-full h-32 bg-primary-50 rounded-[12px] mb-3 flex items-center justify-center relative overflow-hidden border border-primary-100">
                  <Camera size={28} className="text-primary-700" />
                  <div className="absolute top-0 left-0 w-full h-1 bg-primary-500"></div>
                </div>

                {/* AI Analysis Process */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-primary-700 font-semibold text-[14px]">
                    <Search size={14} />
                    <span>{t("mockup.analyzing")}</span>
                  </div>

                  <div className="bg-primary-50/50 rounded-lg p-3 border border-primary-100 space-y-2">
                    <div className="flex justify-between items-center pb-2 border-b border-primary-100">
                      <span className="text-neutral-600 text-[14px]">{t("mockup.detected")}</span>
                      <span className="font-bold text-neutral-900 text-sm">{t("mockup.detectedValue")}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-600 text-[14px]">{t("mockup.category")}</span>
                      <span className="font-medium text-neutral-700 bg-white px-2 py-1 rounded shadow-sm border border-neutral-200 text-[14px]">{t("mockup.categoryValue")}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-600 text-[14px]">{t("mockup.condition")}</span>
                      <span className="font-medium text-neutral-700 text-[14px]">{t("mockup.conditionValue")}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-600 text-[14px]">{t("mockup.confidence")}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-2 bg-white rounded-full overflow-hidden shadow-inner">
                          <div className="h-full bg-primary-700 w-[93%] rounded-full"></div>
                        </div>
                        <span className="font-bold text-primary-700 text-[14px]">{t("mockup.confidenceValue")}</span>
                      </div>
                    </div>
                  </div>

                  {/* Estimated Value */}
                  <div className="bg-primary-800 rounded-lg p-3 text-white flex items-center justify-between shadow-md">
                    <div className="flex items-center gap-2">
                      <TrendingUp size={16} className="text-primary-200" />
                      <span className="font-medium text-sm">{t("mockup.estimatedValue")}</span>
                    </div>
                    <span className="font-bold text-base tracking-tight">{t("mockup.estimatedValueRange")}</span>
                  </div>
                </div>
              </div>
            </div>
          </ScrollAnimation>

          <ScrollAnimation type="fade-left" className="order-1 lg:order-2 flex flex-col justify-center">
            <h3 className="font-heading text-xl md:text-2xl font-bold text-neutral-900 mb-3 tracking-tight">{t("vision.title")}</h3>
            <p className="text-sm md:text-base text-neutral-600 mb-6 leading-relaxed">
              {t("vision.description")}
            </p>
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-primary-700 shrink-0 mt-1" />
                <span className="text-neutral-600 text-body-sm">{t("vision.list.identify")}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-primary-700 shrink-0 mt-1" />
                <span className="text-neutral-600 text-body-sm">{t("vision.list.estimate")}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-primary-700 shrink-0 mt-1" />
                <span className="text-neutral-600 text-body-sm">{t("vision.list.prepare")}</span>
              </li>
            </ul>
          </ScrollAnimation>
        </div>

        {/* Feature 2: Smart Logistics & Verified Network */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-center mb-10 lg:mb-16">
          <ScrollAnimation type="fade-in" className="flex flex-col justify-center">
            <div className="w-8 h-8 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-700 mb-3 shadow-sm border border-neutral-200">
              <Shield size={16} strokeWidth={1.5} />
            </div>
            <h3 className="font-heading text-xl md:text-2xl font-bold text-neutral-900 mb-3 tracking-tight">{t("trust.title")}</h3>
            <p className="text-sm md:text-base text-neutral-600 mb-6 leading-relaxed">
              {t("trust.description")}
            </p>
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-primary-700 shrink-0 mt-1" />
                <span className="text-neutral-600 text-body-sm">{t("trust.list.profiles")}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-primary-700 shrink-0 mt-1" />
                <span className="text-neutral-600 text-body-sm">{t("trust.list.tracking")}</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-primary-700 shrink-0 mt-1" />
                <span className="text-neutral-600 text-body-sm">{t("trust.list.payments")}</span>
              </li>
            </ul>
          </ScrollAnimation>

          <ScrollAnimation type="fade-in">
            <div className="relative w-full max-w-sm mx-auto lg:mx-0 lg:ml-auto">
              {/* Map/Logistics Mockup Card */}
              <div className="bg-white rounded-[24px] shadow-md border border-neutral-200 p-5 relative z-10 overflow-hidden">
                
                {/* Map Visual (Abstract) */}
                <div className="w-full h-24 bg-neutral-50 rounded-[12px] mb-3 relative overflow-hidden border border-neutral-200">
                  {/* Abstract map lines */}
                  <svg className="absolute inset-0 w-full h-full text-neutral-200" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path d="M0 20 Q 30 10, 50 40 T 100 30" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M0 60 Q 40 80, 60 50 T 100 70" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M30 0 L 30 100" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
                    <path d="M70 0 L 70 100" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
                  </svg>
                  
                  {/* Route Line */}
                  <svg className="absolute inset-0 w-full h-full text-primary-500" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path d="M20 80 Q 40 40, 80 20" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="4 4" />
                  </svg>

                  {/* Location Pins */}
                  <div className="absolute top-[20%] right-[20%] w-6 h-6 bg-white rounded-full shadow-lg flex items-center justify-center text-primary-700 border border-primary-100 z-10">
                    <MapPin size={12} fill="currentColor" className="relative z-10" />
                  </div>
                  <div className="absolute bottom-[20%] left-[20%] w-6 h-6 bg-primary-800 rounded-full shadow-lg flex items-center justify-center text-white z-10">
                    <Truck size={12} className="relative z-10" />
                  </div>
                </div>

                {/* Collector Info */}
                <div className="bg-neutral-50 rounded-lg p-3 border border-neutral-200">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center text-primary-700 font-bold text-base border-2 border-white shadow-sm">
                      {t("mockup2.collectorInitial")}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-neutral-900 text-sm">{t("mockup2.collectorName")}</h4>
                        <ShieldCheck size={12} className="text-primary-700" />
                      </div>
                      <p className="text-[14px] text-neutral-600">{t("mockup2.verifiedRating")}</p>
                    </div>
                  </div>
                </div>

                {/* Status Indicator */}
                <div className="mt-3 flex items-center justify-between text-[14px]">
                  <div className="flex items-center gap-2 text-primary-700 font-medium">
                    <span className="inline-block rounded-full h-2 w-2 bg-primary-500" aria-hidden />
                    {t("mockup2.arriving")}
                  </div>
                  <span className="text-neutral-600 font-medium text-[14px] bg-white px-2 py-1 rounded shadow-sm border border-neutral-200">{t("mockup2.live")}</span>
                </div>
              </div>
            </div>
          </ScrollAnimation>
        </div>
      </PageContainer>
    </section>
  );
}
