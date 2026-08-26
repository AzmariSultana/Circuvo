"use client";

import React from "react";
import { 
  Trash2, 
  Truck, 
  Factory, 
  Recycle,
  Leaf, 
  ArrowRight,
  ArrowDown
} from "lucide-react";
import { ScrollAnimation } from "@/components/animations/ScrollAnimation";
import { PageContainer } from "@/components/PageContainer";

export function SustainabilitySection() {
  return (
    <section className="pb-16 md:pb-20 lg:pb-24 bg-white relative overflow-hidden">
      {/* Decorative Gradients */}
      <div className="absolute bottom-0 right-0 w-full h-[600px] bg-[radial-gradient(ellipse_at_bottom_right,_var(--tw-gradient-stops))] from-emerald-50/50 via-transparent to-transparent pointer-events-none"></div>
      
      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto relative z-10">
        
        {/* Part 1: Circular Economy Flow (Simplified) */}
        <ScrollAnimation type="fade-up" className="mb-8">
          <div className="bg-[#F8FAF9] rounded-[24px] p-8 md:p-10 border border-emerald-50/80 shadow-sm">
            <h3 className="text-center font-heading text-xl md:text-2xl font-bold text-neutral-900 mb-8">
              The Circular Economy Flow
            </h3>
            
            <div className="flex flex-col lg:flex-row items-center justify-between gap-4 lg:gap-2 max-w-5xl mx-auto">
              
              <div className="flex flex-col items-center text-center max-w-[120px] w-full">
                <div className="w-14 h-14 rounded-full bg-white shadow-sm border border-emerald-100 flex items-center justify-center text-neutral-600 mb-3 relative z-10 hover:scale-110 transition-transform">
                  <Trash2 size={24} />
                </div>
                <span className="text-[13px] md:text-sm font-semibold text-neutral-800">Waste</span>
              </div>

              <ArrowRight className="hidden lg:block text-emerald-300 shrink-0 relative z-0" />
              <ArrowDown className="block lg:hidden text-emerald-300 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[120px] w-full">
                <div className="w-14 h-14 rounded-full bg-white shadow-sm border border-emerald-100 flex items-center justify-center text-emerald-600 mb-3 relative z-10 hover:scale-110 transition-transform">
                  <Truck size={24} />
                </div>
                <span className="text-[13px] md:text-sm font-semibold text-neutral-800">Collection</span>
              </div>

              <ArrowRight className="hidden lg:block text-emerald-300 shrink-0" />
              <ArrowDown className="block lg:hidden text-emerald-300 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[120px] w-full">
                <div className="w-14 h-14 rounded-full bg-white shadow-sm border border-emerald-100 flex items-center justify-center text-emerald-600 mb-3 relative z-10 hover:scale-110 transition-transform">
                  <Factory size={24} />
                </div>
                <span className="text-[13px] md:text-sm font-semibold text-neutral-800">Processing</span>
              </div>

              <ArrowRight className="hidden lg:block text-emerald-300 shrink-0" />
              <ArrowDown className="block lg:hidden text-emerald-300 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[120px] w-full">
                <div className="w-14 h-14 rounded-full bg-white shadow-sm border border-emerald-100 flex items-center justify-center text-emerald-600 mb-3 relative z-10 hover:scale-110 transition-transform">
                  <Recycle size={24} />
                </div>
                <span className="text-[13px] md:text-sm font-semibold text-neutral-800">Recovery</span>
              </div>

              <ArrowRight className="hidden lg:block text-emerald-300 shrink-0" />
              <ArrowDown className="block lg:hidden text-emerald-300 my-1 shrink-0" />

              <div className="flex flex-col items-center text-center max-w-[120px] w-full">
                <div className="w-14 h-14 rounded-full bg-emerald-600 shadow-md border border-emerald-500 flex items-center justify-center text-white mb-3 relative z-10 hover:scale-110 transition-transform">
                  <Leaf size={24} />
                </div>
                <span className="text-[13px] md:text-sm font-semibold text-emerald-700 leading-tight">Resources<br/>Re-enter</span>
              </div>
            </div>

            <p className="text-center text-neutral-600 mt-8 max-w-2xl mx-auto italic text-[14px] md:text-[15px] border-t border-emerald-100/50 pt-5">
              "Keeping valuable materials in use through a more efficient recovery cycle."
            </p>
          </div>
        </ScrollAnimation>

        {/* Part 2: Sustainable Development Goals (Reduced to 3) */}
        <ScrollAnimation type="fade-up">
          <div className="text-center mb-8">
            <h3 className="font-heading text-xl md:text-2xl font-bold text-neutral-900 mb-2">
              Our Contribution to the SDGs
            </h3>
            <p className="text-[14px] md:text-[15px] text-neutral-600">
              Where Circuvo’s work aligns with global sustainability goals.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {/* SDG 8 */}
            <div className="bg-white rounded-[20px] p-6 border border-emerald-100 shadow-sm relative overflow-hidden group hover:border-[#A21942]/30 transition-all hover:shadow-md">
              <div className="absolute top-0 right-0 bg-[#A21942] text-white font-bold text-[11px] px-3 py-1 rounded-bl-lg tracking-wider">SDG 8</div>
              <h4 className="font-heading font-bold text-neutral-900 mt-3 mb-2 text-[15px] leading-tight">Decent Work & Economic Growth</h4>
              <p className="text-[13px] md:text-[14px] text-neutral-600 leading-relaxed">Creating more accessible earning opportunities for local collectors through Circuvo’s organized collection network.</p>
            </div>

            {/* SDG 11 */}
            <div className="bg-white rounded-[20px] p-6 border border-emerald-100 shadow-sm relative overflow-hidden group hover:border-[#FD9D24]/30 transition-all hover:shadow-md">
              <div className="absolute top-0 right-0 bg-[#FD9D24] text-white font-bold text-[11px] px-3 py-1 rounded-bl-lg tracking-wider">SDG 11</div>
              <h4 className="font-heading font-bold text-neutral-900 mt-3 mb-2 text-[15px] leading-tight">Sustainable Cities & Communities</h4>
              <p className="text-[13px] md:text-[14px] text-neutral-600 leading-relaxed">Helping communities manage recyclable waste through organized collection and recovery.</p>
            </div>

            {/* SDG 12 */}
            <div className="bg-white rounded-[20px] p-6 border border-emerald-100 shadow-sm relative overflow-hidden group hover:border-[#BF8B2E]/30 transition-all hover:shadow-md">
              <div className="absolute top-0 right-0 bg-[#BF8B2E] text-white font-bold text-[11px] px-3 py-1 rounded-bl-lg tracking-wider">SDG 12</div>
              <h4 className="font-heading font-bold text-neutral-900 mt-3 mb-2 text-[15px] leading-tight">Responsible Consumption & Production</h4>
              <p className="text-[13px] md:text-[14px] text-neutral-600 leading-relaxed">Helping users recover recyclable materials and make more responsible choices about waste.</p>
            </div>
          </div>
        </ScrollAnimation>

      </PageContainer>
    </section>
  );
}
