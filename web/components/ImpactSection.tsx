"use client";

import React, { useEffect, useState, useRef } from "react";
import { motion, useInView, animate } from "framer-motion";
import { publicEnv } from "@/lib/env";
import { PageContainer } from "@/components/PageContainer";
import { Recycle, Truck, Users, Leaf } from "lucide-react";

interface LandingStats {
  totalWasteRecycled: number;
  completedPickups: number;
  verifiedCollectors: number;
  recyclingCompanies: number;
  co2Reduced: number;
}

const DEFAULT_STATS: LandingStats = {
  totalWasteRecycled: 0,
  completedPickups: 0,
  verifiedCollectors: 0,
  recyclingCompanies: 0,
  co2Reduced: 0,
};

function AnimatedCounter({ value, duration = 2 }: { value: number; duration?: number }) {
  const [count, setCount] = useState(0);
  const nodeRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(nodeRef, { once: true, margin: "-50px" });

  useEffect(() => {
    if (inView) {
      const controls = animate(0, value, {
        duration,
        ease: "easeOut",
        onUpdate(v) {
          setCount(Math.floor(v));
        },
      });
      return () => controls.stop();
    }
  }, [value, inView, duration]);

  return <span ref={nodeRef}>{count.toLocaleString()}</span>;
}

export function ImpactSection() {
  const [stats, setStats] = useState<LandingStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      try {
        const res = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/landing/stats`);
        if (!res.ok) throw new Error("Failed to fetch stats");
        const json = await res.json();
        
        // Ensure values are numbers and fallback to 0 if missing
        setStats({
          totalWasteRecycled: typeof json.data.totalWasteRecycled === 'number' ? json.data.totalWasteRecycled : 0,
          completedPickups: typeof json.data.completedPickups === 'number' ? json.data.completedPickups : 0,
          verifiedCollectors: typeof json.data.verifiedCollectors === 'number' ? json.data.verifiedCollectors : 0,
          recyclingCompanies: typeof json.data.recyclingCompanies === 'number' ? json.data.recyclingCompanies : 0,
          co2Reduced: typeof json.data.co2Reduced === 'number' ? json.data.co2Reduced : 0,
        });
      } catch (err) {
        console.error("Failed to load impact stats:", err);
        setStats(DEFAULT_STATS);
      } finally {
        setLoading(false);
      }
    }
    fetchStats();
  }, []);

  if (loading || !stats) {
    // Show skeleton/loading state
    return (
      <section className="py-10 md:py-12 lg:py-16 lg:min-h-[85vh] flex flex-col justify-center bg-gradient-to-br from-[#F4F5F0] to-[#EAF0E6] relative overflow-hidden border-y border-neutral-100">
        <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto relative z-10 w-full">
          <div className="text-center mb-10 md:mb-12 opacity-50 animate-pulse">
            <div className="h-10 w-64 bg-neutral-200 rounded-lg mx-auto mb-4" />
            <div className="h-4 w-96 bg-neutral-200 rounded mx-auto" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8 opacity-50 animate-pulse">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="bg-white rounded-[20px] border border-[#114E29]/10 p-6 h-[140px]" />
            ))}
          </div>
        </PageContainer>
      </section>
    );
  }

  const partners = stats.verifiedCollectors + stats.recyclingCompanies;

  const statCards = [
    {
      title: "Kg Waste Recycled",
      value: stats.totalWasteRecycled,
      icon: <Recycle size={24} className="text-emerald-600" />,
      suffix: "+",
    },
    {
      title: "Successful Pickups",
      value: stats.completedPickups,
      icon: <Truck size={24} className="text-emerald-600" />,
      suffix: "+",
    },
    {
      title: "Verified Partners",
      value: partners,
      icon: <Users size={24} className="text-emerald-600" />,
      suffix: "+",
    },
    {
      title: "Kg CO₂ Reduced",
      value: stats.co2Reduced,
      icon: <Leaf size={24} className="text-emerald-600" />,
      suffix: "",
    },
  ];

  return (
    <section id="impact" className="py-10 md:py-12 lg:py-16 lg:min-h-[85vh] flex flex-col justify-center bg-gradient-to-b from-stone-50 to-white relative overflow-hidden border-t border-neutral-100">
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-gradient-to-bl from-blue-400/5 to-transparent rounded-bl-full pointer-events-none -translate-y-1/4 translate-x-1/4"></div>
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-gradient-to-tr from-emerald-400/5 to-transparent rounded-tr-full pointer-events-none translate-y-1/4 -translate-x-1/4"></div>

      <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto relative z-10">
        <div className="text-center mb-10 md:mb-12">
          <h2 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-neutral-900 mb-3 tracking-tight leading-tight">Circuvo by the Numbers</h2>
          <p className="font-body text-[15px] md:text-base text-neutral-600 max-w-xl mx-auto leading-relaxed">
            Turning everyday activity into measurable progress.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 lg:gap-8">
          {statCards.map((stat, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              className="bg-white/80 backdrop-blur-sm rounded-[24px] p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-neutral-200/60 transition-all group flex flex-col items-center justify-center text-center relative overflow-hidden"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
              <div className="relative z-10 flex flex-col items-center">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-neutral-50 to-neutral-100 text-neutral-600 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:text-emerald-600 group-hover:from-emerald-50 group-hover:to-emerald-100/50 transition-all duration-300 shadow-sm border border-neutral-200/50 group-hover:border-emerald-200/50 [&>svg]:w-7 [&>svg]:h-7">
                  {stat.icon}
                </div>
                <div className="text-[32px] md:text-[40px] font-bold text-neutral-900 mb-1 flex items-center justify-center tracking-tight leading-none group-hover:text-emerald-600 transition-colors">
                  <AnimatedCounter value={stat.value} />
                  <span className="text-neutral-400 text-[24px] md:text-[28px] ml-1">{stat.suffix}</span>
                </div>
                <h3 className="font-heading text-xs md:text-sm font-bold text-neutral-500 tracking-wide uppercase">{stat.title}</h3>
              </div>
            </motion.div>
          ))}
        </div>
      </PageContainer>
    </section>
  );
}
