import Image from "next/image";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Button } from "@/components/Button";
import { NavBar } from "@/components/NavBar";
import { NavAuthActions } from "@/components/NavAuthActions";
import { PageContainer } from "@/components/PageContainer";
import {
  Truck,
  Camera,
  MapPin,
  ShieldCheck,
  Gift,
  Route,
  ClipboardList,
  CheckCircle2,
  FileText,
  ThumbsUp,
  ArrowRight,
} from "lucide-react";
import { HowItWorks } from "@/components/HowItWorks";
import { ScrollAnimation, ScrollAnimationChild } from "@/components/animations/ScrollAnimation";
import { FeaturesSection } from "@/components/FeaturesSection";
import { ImpactSection } from "@/components/ImpactSection";

export default async function Home() {
  const cookieStore = await cookies();
  const token = cookieStore.get("access_token")?.value;
  if (token) {
    try {
      const payloadBase64 = token.split(".")[1];
      if (payloadBase64) {
        const payload = JSON.parse(Buffer.from(payloadBase64, "base64").toString());
        if (payload.role === "COLLECTOR") {
          redirect("/collector");
        } else if (payload.role === "ADMIN") {
          redirect("/admin");
        } else if (payload.role === "RECYCLING_COMPANY") {
          redirect("/recycling/dashboard");
        } else {
          redirect("/dashboard");
        }
      }
    } catch {
      // Ignore parse errors, just show the landing page
    }
  }

  return (
    <>
      <NavBar
        brand={
          <div className="flex flex-col">
            <span className="font-heading text-h4 text-neutral-900 leading-none">Circuvo</span>
          </div>
        }
        links={[
          { label: "How It Works", href: "#how-it-works" },
          { label: "Impact", href: "#impact" },
          { label: "About", href: "/about" },
        ]}
        actions={<NavAuthActions />}
      />

      <main className="flex flex-col">
        {/* HERO SECTION */}
        <section id="home" className="relative bg-[#F4F5F0] py-4 md:py-6 lg:py-8 overflow-hidden">
          {/* Subtle Ambient Gradients */}
          <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-gradient-to-b from-[#114E29]/10 to-transparent rounded-full blur-[120px] -translate-y-1/3 translate-x-1/3 pointer-events-none"></div>
          <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-gradient-to-tr from-emerald-600/5 to-transparent rounded-full blur-[100px] translate-y-1/3 -translate-x-1/4 pointer-events-none"></div>
          
          <ScrollAnimation type="fade-up">
            <PageContainer className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-8 items-center px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
              <div className="flex flex-col max-w-[540px]">
              {/* Pill Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/60 backdrop-blur-md text-[#114E29] text-[13px] font-semibold mb-3 md:mb-4 w-max border border-[#114E29]/10 shadow-sm transition-all hover:bg-white/80">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                Now available in Dhaka
              </div>
              
              {/* Headline */}
              <h1 className="font-heading text-[40px] md:text-[48px] lg:text-[56px] font-extrabold text-[#0D1F16] mb-6 tracking-tight leading-[1.1] max-w-[560px]">
                Transforming Waste into <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#114E29] to-emerald-500 relative inline-block whitespace-nowrap">Value</span>
              </h1>
              
              {/* Description */}
              <p className="font-body text-[17px] md:text-[19px] font-medium text-[#4B6358]/80 mb-8 leading-[1.7] max-w-[480px]">
                Snap a photo. Know the value. Get it picked up. Circuvo makes recycling smart, transparent, and rewarding with AI-powered insights and a verified collector network.
              </p>
              
              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <Button size="lg" href="/signup" className="bg-[#114E29] hover:bg-[#0A3019] text-white rounded-[12px] px-8 h-[52px] text-[15px] font-semibold transition-all hover:-translate-y-0.5 border-none shadow-[0_8px_20px_rgb(17,78,41,0.2)]">
                  Request a pickup
                </Button>
                <Button size="lg" variant="secondary" href="#how-it-works" className="rounded-[12px] px-8 h-[52px] border-transparent text-[#114E29] text-[15px] font-semibold transition-all hover:-translate-y-0.5 bg-[#114E29]/5 hover:bg-[#114E29]/10 shadow-none">
                  Learn how it works
                </Button>
              </div>
              
              {/* Trust Badges below CTA */}
              <div className="flex flex-wrap items-center gap-x-8 gap-y-4 pt-6 border-t border-[#114E29]/10">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-100/50 flex items-center justify-center">
                    <ShieldCheck className="text-[#114E29]" size={16} />
                  </div>
                  <span className="text-[13px] font-medium text-[#4B6358]">Verified Collectors</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-100/50 flex items-center justify-center">
                    <MapPin className="text-[#114E29]" size={16} />
                  </div>
                  <span className="text-[13px] font-medium text-[#4B6358]">Smart Tracking</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-emerald-100/50 flex items-center justify-center">
                    <Gift className="text-[#114E29]" size={16} />
                  </div>
                  <span className="text-[13px] font-medium text-[#4B6358]">Green Rewards</span>
                </div>
              </div>
            </div>

            <div className="relative lg:w-full lg:ml-auto flex justify-center mt-6 lg:mt-0">
              <div className="relative w-[280px] h-[280px] md:w-[360px] md:h-[360px] lg:w-[400px] lg:h-[400px] flex items-center justify-center group animate-float z-10">
                <Image
                  src="/images/circuvo-bin.png"
                  alt="Circuvo Mascot"
                  fill
                  className="object-contain transition-transform duration-700 group-hover:scale-[1.03]"
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              </div>
              
              {/* Floating feature badges */}
              <div className="absolute top-1/4 right-0 md:-right-8 bg-white/90 backdrop-blur-md px-4 py-3 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-white/40 flex items-center gap-3 z-20 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
                <div className="w-8 h-8 rounded-full bg-[#E8F5E9] flex items-center justify-center text-[#114E29]">
                  <Camera size={16} />
                </div>
                <div>
                  <p className="text-[13px] font-bold text-[#1A2E22]">AI Recognition</p>
                </div>
              </div>
              
              <div className="absolute bottom-1/4 left-0 md:-left-8 bg-white/90 backdrop-blur-md px-4 py-3 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-white/40 flex items-center gap-3 z-20 animate-fade-in-up" style={{ animationDelay: '0.4s' }}>
                <div className="w-8 h-8 rounded-full bg-[#E8F5E9] flex items-center justify-center text-[#114E29]">
                  <Truck size={16} />
                </div>
                <div>
                  <p className="text-[13px] font-bold text-[#1A2E22]">Fast Pickup</p>
                </div>
              </div>
            </div>
          </PageContainer>
        </ScrollAnimation>
      </section>
      {/* HOW IT WORKS */}
        <HowItWorks />

        <FeaturesSection />

        {/* IMPACT STATISTICS */}
        <div id="impact">
          <ImpactSection />
        </div>
      </main>

      {/* FINAL CTA */}
      <section className="py-6 md:py-8 bg-gradient-to-br from-[#EAF0E6] to-[#DFEBE3] border-t border-[#114E29]/10">
        <PageContainer className="px-6 md:px-12 lg:px-16 max-w-4xl mx-auto text-center">
          <ScrollAnimation type="fade-up">
            <h2 className="text-[28px] md:text-[36px] font-bold text-neutral-900 mb-2">Ready to make an impact?</h2>
            <p className="text-neutral-600 mb-4 text-[16px] md:text-[18px]">
              Join the Circuvo ecosystem today and help us build a cleaner, greener Bangladesh.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Button href="/signup" className="bg-[#114E29] hover:bg-green-800 text-white rounded-full px-8 h-[52px]">
                Get Started for Free
              </Button>
            </div>
          </ScrollAnimation>
        </PageContainer>
      </section>

      {/* FOOTER */}
      <footer className="bg-white py-4 md:py-6 border-t border-neutral-200">
        <PageContainer className="px-6 md:px-12 lg:px-16 max-w-[800px] mx-auto flex flex-col items-center justify-center text-center gap-1.5">
          <span className="font-heading text-[18px] font-bold text-neutral-900 tracking-tight leading-none mb-1">Circuvo</span>
          <p className="text-[13px] text-neutral-500 leading-tight">
            Building a cleaner, greener, and smarter Bangladesh.
          </p>
          <p className="text-[12px] text-neutral-400 leading-tight mt-1">
            &copy; {new Date().getFullYear()} Circuvo. All rights reserved.
          </p>
        </PageContainer>
      </footer>
    </>
  );
}
