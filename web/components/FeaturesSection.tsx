"use client";

import React from "react";
import { Camera, ShieldCheck, Gift, MapPin, Search, Cpu, CheckCircle2, TrendingUp, Truck, Shield } from "lucide-react";
import { ScrollAnimation, ScrollAnimationChild } from "@/components/animations/ScrollAnimation";
import { PageContainer } from "@/components/PageContainer";

export function FeaturesSection() {
  return (
    <section id="features" className="py-10 md:py-12 lg:py-16 lg:min-h-[90vh] flex flex-col justify-center bg-[#F8FAF9] relative overflow-hidden border-t border-emerald-50">
      <div className="absolute inset-0 bg-[url('/noise.png')] opacity-[0.02] mix-blend-overlay pointer-events-none"></div>
      
      {/* Decorative Gradients */}
      <div className="absolute top-0 left-0 w-full h-[600px] bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-blue-100/30 via-transparent to-transparent pointer-events-none"></div>
      <div className="absolute bottom-0 right-0 w-full h-[800px] bg-[radial-gradient(ellipse_at_bottom_right,_var(--tw-gradient-stops))] from-emerald-100/40 via-transparent to-transparent pointer-events-none"></div>
      
      <div className="absolute top-1/3 right-0 w-[500px] h-[500px] bg-emerald-400/5 rounded-full blur-[120px] pointer-events-none translate-x-1/4"></div>

      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto relative z-10">
        <ScrollAnimation type="fade-up" className="mb-6 md:mb-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-100 text-[#114E29] text-xs font-semibold mb-2">
            <Cpu size={14} />
            Powered by Circuvo Vision AI
          </div>
          <h2 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-neutral-900 mb-3 tracking-tight max-w-2xl mx-auto leading-tight">
            Technology That <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-emerald-400">Understands Waste</span>
          </h2>
          <p className="font-body text-[15px] md:text-base text-neutral-600 max-w-xl mx-auto leading-relaxed">
            Circuvo Vision AI analyzes waste from a simple image, helping turn what you see into useful, actionable information.
          </p>
        </ScrollAnimation>

        {/* Feature 1: AI Vision */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-center mb-6 md:mb-10">
          <ScrollAnimation type="fade-in" className="order-2 lg:order-1">
            <div className="relative w-full max-w-sm mx-auto lg:mx-0">
              {/* Dashboard Mockup Card */}
              <div className="bg-white/95 backdrop-blur-xl rounded-[24px] shadow-[0_20px_60px_-15px_rgba(16,185,129,0.1)] border border-emerald-100/50 p-5 relative z-10">
                
                {/* Uploaded Image Representation */}
                <div className="w-full h-32 bg-emerald-50 rounded-[12px] mb-3 flex items-center justify-center relative overflow-hidden border border-emerald-100">
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-100/50 to-transparent"></div>
                  <Camera size={28} className="text-emerald-400" />
                  {/* Scanning Animation */}
                  <div className="absolute top-0 left-0 w-full h-1 bg-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.8)] animate-scan"></div>
                </div>

                {/* AI Analysis Process */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-emerald-600 font-semibold text-xs">
                    <Search size={14} className="animate-pulse" />
                    <span>Analyzing Image...</span>
                  </div>

                  <div className="bg-emerald-50/50 rounded-lg p-3 border border-emerald-100/50 space-y-2">
                    <div className="flex justify-between items-center pb-2 border-b border-emerald-100">
                      <span className="text-neutral-500 text-xs">Detected</span>
                      <span className="font-bold text-[#1A2E22] text-sm">Laptop</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-500 text-xs">Category</span>
                      <span className="font-medium text-neutral-700 bg-white px-2 py-0.5 rounded shadow-sm border border-neutral-100 text-[10px]">E-Waste</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-500 text-xs">Condition</span>
                      <span className="font-medium text-neutral-700 text-xs">Used</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-neutral-500 text-xs">Confidence</span>
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-white rounded-full overflow-hidden shadow-inner">
                          <div className="h-full bg-emerald-500 w-[93%] rounded-full"></div>
                        </div>
                        <span className="font-bold text-emerald-600 text-xs">93%</span>
                      </div>
                    </div>
                  </div>

                  {/* Estimated Value */}
                  <div className="bg-gradient-to-r from-[#114E29] to-[#166534] rounded-lg p-3 text-white flex items-center justify-between shadow-md">
                    <div className="flex items-center gap-2">
                      <TrendingUp size={16} className="text-emerald-300" />
                      <span className="font-medium text-sm">Estimated Value</span>
                    </div>
                    <span className="font-bold text-base tracking-tight">৳18,000 – ৳20,000</span>
                  </div>
                </div>
              </div>
              
              {/* Decorative blobs */}
              <div className="absolute -top-6 -right-6 w-32 h-32 bg-emerald-100 rounded-full blur-2xl -z-10"></div>
              <div className="absolute -top-6 -right-6 w-32 h-32 bg-neutral-100 rounded-full blur-2xl -z-10"></div>
              <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-neutral-200/30 rounded-full blur-2xl -z-10"></div>
            </div>
          </ScrollAnimation>

          <ScrollAnimation type="fade-left" className="order-1 lg:order-2 flex flex-col justify-center">
            <h3 className="font-heading text-xl md:text-2xl font-bold text-neutral-900 mb-3 tracking-tight">Turn Images into Useful Insights</h3>
            <p className="text-sm md:text-base text-neutral-600 mb-6 leading-relaxed">
              Circuvo Vision AI analyzes uploaded waste images to recognize materials and provide relevant information about what they are worth.
            </p>
            <ul className="space-y-1.5">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-neutral-400 shrink-0 mt-0.5" />
                <span className="text-neutral-600 text-[13px] md:text-sm">Identify categories of recyclable materials</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-neutral-400 shrink-0 mt-0.5" />
                <span className="text-neutral-600 text-[13px] md:text-sm">Get estimated values based on current market data</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-neutral-400 shrink-0 mt-0.5" />
                <span className="text-neutral-600 text-[13px] md:text-sm">Understand how identified materials can be prepared for collection</span>
              </li>
            </ul>
          </ScrollAnimation>
        </div>

        {/* Feature 2: Smart Logistics & Verified Network */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-center mb-10 lg:mb-16">
          <ScrollAnimation type="fade-in" className="flex flex-col justify-center">
            <div className="w-8 h-8 rounded-lg bg-neutral-100 flex items-center justify-center text-neutral-600 mb-3 shadow-sm border border-neutral-200">
              <Shield size={16} strokeWidth={1.5} />
            </div>
            <h3 className="font-heading text-xl md:text-2xl font-bold text-neutral-900 mb-3 tracking-tight">Built for Trust and Visibility</h3>
            <p className="text-sm md:text-base text-neutral-600 mb-6 leading-relaxed">
              Keep every collection interaction clear and accountable with verified collectors, location visibility, and a complete record of transactions.
            </p>
            <ul className="space-y-1.5">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-neutral-400 shrink-0 mt-0.5" />
                <span className="text-neutral-600 text-[13px] md:text-sm">Verified collector profiles</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-neutral-400 shrink-0 mt-0.5" />
                <span className="text-neutral-600 text-[13px] md:text-sm">Live pickup location tracking</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={14} className="text-neutral-400 shrink-0 mt-0.5" />
                <span className="text-neutral-600 text-[13px] md:text-sm">Secure payments with a transparent transaction history</span>
              </li>
            </ul>
          </ScrollAnimation>

          <ScrollAnimation type="fade-in">
            <div className="relative w-full max-w-sm mx-auto lg:mx-0 lg:ml-auto">
              {/* Map/Logistics Mockup Card */}
              <div className="bg-white/95 backdrop-blur-xl rounded-[24px] shadow-[0_20px_60px_-15px_rgba(59,130,246,0.1)] border border-blue-100/50 p-5 relative z-10 overflow-hidden">
                
                {/* Map Visual (Abstract) */}
                <div className="w-full h-24 bg-stone-50 rounded-[12px] mb-3 relative overflow-hidden border border-stone-200/50">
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
                  <div className="absolute top-[20%] right-[20%] w-6 h-6 bg-white rounded-full shadow-lg flex items-center justify-center text-emerald-600 border border-emerald-100 z-10 group">
                    <span className="absolute w-full h-full rounded-full bg-emerald-400/50 animate-ping" style={{ animationDuration: '3s' }}></span>
                    <MapPin size={12} fill="currentColor" className="relative z-10" />
                  </div>
                  <div className="absolute bottom-[20%] left-[20%] w-6 h-6 bg-[#114E29] rounded-full shadow-lg flex items-center justify-center text-white z-10">
                    <span className="absolute w-full h-full rounded-full border border-[#114E29]/40 scale-[1.5] animate-pulse"></span>
                    <Truck size={12} className="relative z-10" />
                  </div>
                </div>

                {/* Collector Info */}
                <div className="bg-neutral-50 rounded-lg p-3 border border-neutral-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-700 font-bold text-base border-2 border-white shadow-sm">
                      M
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-bold text-[#1A2E22] text-sm">Alif Hossain</h4>
                        <ShieldCheck size={12} className="text-emerald-500" />
                      </div>
                      <p className="text-xs text-neutral-500">Verified Collector • 4.9 ★</p>
                    </div>
                  </div>
                </div>

                {/* Status Indicator */}
                <div className="mt-3 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-emerald-600 font-medium">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    Arriving in 15 mins
                  </div>
                  <span className="text-neutral-400 font-medium text-[10px] bg-white px-2 py-0.5 rounded shadow-sm border border-neutral-100">LIVE</span>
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
