"use client";

import React from "react";
import { Camera, ShieldCheck, Gift, MapPin, Search, Cpu, CheckCircle2, TrendingUp, Truck, Shield } from "lucide-react";
import { ScrollAnimation, ScrollAnimationChild } from "@/components/animations/ScrollAnimation";
import { PageContainer } from "@/components/PageContainer";

export function FeaturesSection() {
  return (
    <section id="features" className="py-6 md:py-8 lg:py-10 bg-white relative overflow-hidden">
      <div className="absolute inset-0 bg-[url('/noise.png')] opacity-[0.02] mix-blend-overlay pointer-events-none"></div>
      
      {/* Decorative Gradients */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-emerald-50/50 rounded-full blur-[100px] pointer-events-none translate-x-1/3 -translate-y-1/3"></div>
      <div className="absolute bottom-0 left-0 w-[800px] h-[800px] bg-[#114E29]/5 rounded-full blur-[120px] pointer-events-none -translate-x-1/3 translate-y-1/3"></div>

      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto relative z-10">
        <ScrollAnimation type="fade-up" className="mb-6 md:mb-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-100 text-[#114E29] text-sm font-semibold mb-2">
            <Cpu size={16} />
            Powered by Circuvo Vision AI
          </div>
          <h2 className="text-3xl md:text-[40px] lg:text-5xl font-extrabold text-[#1A2E22] mb-2 tracking-tight max-w-3xl mx-auto leading-tight">
            Advanced technology. <br className="hidden md:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#114E29] to-emerald-600">Simpler recycling.</span>
          </h2>
          <p className="text-base md:text-lg text-[#4B6358] max-w-2xl mx-auto">
            We've combined artificial intelligence with real-time logistics to create the most seamless waste management experience.
          </p>
        </ScrollAnimation>

        {/* Feature 1: AI Vision */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-center mb-8 md:mb-12">
          <ScrollAnimation type="fade-right" className="order-2 lg:order-1">
            <div className="relative w-full max-w-md mx-auto lg:mx-0">
              {/* AI Mockup Card */}
              <div className="bg-white rounded-[24px] shadow-[0_20px_40px_rgb(0,0,0,0.08)] border border-neutral-100 p-5 relative z-10">
                
                {/* Uploaded Image Representation */}
                <div className="w-full h-40 bg-stone-100 rounded-[16px] mb-3 flex items-center justify-center relative overflow-hidden border border-stone-200/50">
                  <div className="absolute inset-0 bg-gradient-to-br from-transparent to-stone-200/30"></div>
                  <Camera size={36} className="text-stone-300" />
                  {/* Scanning Animation */}
                  <div className="absolute top-0 left-0 w-full h-1 bg-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.8)] animate-scan"></div>
                </div>

                {/* AI Analysis Process */}
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-emerald-600 font-semibold text-sm">
                    <Search size={18} className="animate-pulse" />
                    <span>Analyzing Image...</span>
                  </div>

                  <div className="bg-emerald-50/50 rounded-xl p-4 border border-emerald-100/50 space-y-3">
                    <div className="flex justify-between items-center pb-3 border-b border-emerald-100">
                      <span className="text-neutral-500 text-sm">Detected</span>
                      <span className="font-bold text-[#1A2E22]">Laptop</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-500 text-sm">Category</span>
                      <span className="font-medium text-neutral-700 bg-white px-2 py-0.5 rounded shadow-sm border border-neutral-100 text-xs">E-Waste</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-500 text-sm">Condition</span>
                      <span className="font-medium text-neutral-700">Used</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-500 text-sm">Confidence</span>
                      <div className="flex items-center gap-2">
                        <div className="w-20 h-2 bg-white rounded-full overflow-hidden shadow-inner">
                          <div className="h-full bg-emerald-500 w-[93%] rounded-full"></div>
                        </div>
                        <span className="font-bold text-emerald-600 text-sm">93%</span>
                      </div>
                    </div>
                  </div>

                  {/* Estimated Value */}
                  <div className="bg-gradient-to-r from-[#114E29] to-[#166534] rounded-xl p-4 text-white flex items-center justify-between shadow-lg">
                    <div className="flex items-center gap-2">
                      <TrendingUp size={20} className="text-emerald-300" />
                      <span className="font-medium">Estimated Value</span>
                    </div>
                    <span className="font-bold text-lg tracking-tight">৳4,000 – ৳7,000</span>
                  </div>
                </div>
              </div>
              
              {/* Decorative blobs */}
              <div className="absolute -top-6 -right-6 w-32 h-32 bg-emerald-100 rounded-full blur-2xl -z-10"></div>
              <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-[#114E29]/10 rounded-full blur-2xl -z-10"></div>
            </div>
          </ScrollAnimation>

          <ScrollAnimation type="fade-left" className="order-1 lg:order-2 flex flex-col justify-center">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-3 shadow-sm border border-emerald-100">
              <Camera size={20} strokeWidth={1.5} />
            </div>
            <h3 className="text-xl md:text-2xl font-bold text-[#1A2E22] mb-1">Instant AI Recognition</h3>
            <p className="text-[15px] md:text-[16px] text-[#4B6358] mb-3 leading-relaxed">
              No more guessing if it's recyclable. Simply point your camera, and Circuvo Vision AI will instantly identify the waste type, condition, and provide an accurate market value estimate.
            </p>
            <ul className="space-y-1.5">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-[#4B6358] text-[14px] md:text-[15px]">Identify 50+ categories of recyclable materials instantly</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-[#4B6358] text-[14px] md:text-[15px]">Get real-time market value estimates before you sell</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-[#4B6358] text-[14px] md:text-[15px]">Receive guidance on how to properly prepare waste for pickup</span>
              </li>
            </ul>
          </ScrollAnimation>
        </div>

        {/* Feature 2: Smart Logistics & Verified Network */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 items-center">
          <ScrollAnimation type="fade-right" className="flex flex-col justify-center">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 mb-3 shadow-sm border border-emerald-100">
              <Shield size={20} strokeWidth={1.5} />
            </div>
            <h3 className="text-xl md:text-2xl font-bold text-[#1A2E22] mb-1">Verified Network & Smart Tracking</h3>
            <p className="text-[15px] md:text-[16px] text-[#4B6358] mb-3 leading-relaxed">
              Experience total peace of mind. Every collector on our platform is strictly verified, and you can track their exact location from the moment a pickup is scheduled.
            </p>
            <ul className="space-y-1.5">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-[#4B6358] text-[14px] md:text-[15px]">100% ID and background-checked collector network</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-[#4B6358] text-[14px] md:text-[15px]">Live GPS tracking directly on your dashboard</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                <span className="text-[#4B6358] text-[14px] md:text-[15px]">Secure digital payments and transparent history</span>
              </li>
            </ul>
          </ScrollAnimation>

          <ScrollAnimation type="fade-left">
            <div className="relative w-full max-w-md mx-auto lg:mx-0 lg:ml-auto">
              {/* Map/Logistics Mockup Card */}
              <div className="bg-white rounded-[24px] shadow-[0_20px_40px_rgb(0,0,0,0.08)] border border-neutral-100 p-5 relative z-10 overflow-hidden">
                
                {/* Map Visual (Abstract) */}
                <div className="w-full h-32 bg-stone-50 rounded-[16px] mb-3 relative overflow-hidden border border-stone-200/50">
                  {/* Abstract map lines */}
                  <svg className="absolute inset-0 w-full h-full text-stone-200" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path d="M0 20 Q 30 10, 50 40 T 100 30" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M0 60 Q 40 80, 60 50 T 100 70" fill="none" stroke="currentColor" strokeWidth="2" />
                    <path d="M30 0 L 30 100" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
                    <path d="M70 0 L 70 100" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
                  </svg>
                  
                  {/* Route Line */}
                  <svg className="absolute inset-0 w-full h-full text-emerald-400" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path d="M20 80 Q 40 40, 80 20" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="4 4" className="animate-pulse" />
                  </svg>

                  {/* Location Pins */}
                  <div className="absolute top-[20%] right-[20%] w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center text-emerald-600 border border-emerald-100 z-10">
                    <MapPin size={16} fill="currentColor" />
                  </div>
                  <div className="absolute bottom-[20%] left-[20%] w-8 h-8 bg-[#114E29] rounded-full shadow-lg flex items-center justify-center text-white z-10">
                    <Truck size={16} />
                  </div>
                </div>

                {/* Collector Info */}
                <div className="bg-neutral-50 rounded-xl p-4 border border-neutral-100">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 font-bold text-lg border-2 border-white shadow-sm">
                      M
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-[#1A2E22]">Mohammad Ali</h4>
                        <ShieldCheck size={14} className="text-emerald-500" />
                      </div>
                      <p className="text-sm text-neutral-500">Verified Collector • 4.9 ★</p>
                    </div>
                  </div>
                </div>

                {/* Status Indicator */}
                <div className="mt-4 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2 text-emerald-600 font-medium">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                    </span>
                    Arriving in 15 mins
                  </div>
                  <span className="text-neutral-400 font-medium text-xs bg-white px-2 py-1 rounded shadow-sm border border-neutral-100">LIVE</span>
                </div>
              </div>
              
              {/* Decorative blobs */}
              <div className="absolute -top-6 -left-6 w-32 h-32 bg-emerald-100 rounded-full blur-2xl -z-10"></div>
              <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-[#114E29]/10 rounded-full blur-2xl -z-10"></div>
            </div>
          </ScrollAnimation>
        </div>
      </PageContainer>
    </section>
  );
}
