import { NavBar } from "@/components/NavBar";
import { NavAuthActions } from "@/components/NavAuthActions";
import { PageContainer } from "@/components/PageContainer";
import { Leaf, Users, ShieldCheck, Target, Heart, Globe } from "lucide-react";

export default function AboutPage() {
  const navLinks = [
    { label: "How It Works", href: "/#how-it-works" },
    { label: "Impact", href: "/#impact" },
    { label: "Solution", href: "/solutions" },
    { label: "About", href: "/about" },
  ];

  return (
    <>
      <NavBar
        brand={
          <a href="/" className="flex flex-col">
            <span className="font-heading text-h4 text-neutral-900 leading-none flex items-center">
              <img src="/images/circuvo.png" alt="Circuvo Logo" className="h-6 w-auto rounded-sm mr-2" />
              Circuvo
            </span>
          </a>
        }
        links={navLinks}
        actions={<NavAuthActions />}
      />

      <main className="flex flex-col min-h-screen bg-stone-50 pb-24">
        {/* HEADER SECTION */}
        <section className="relative bg-gradient-to-b from-stone-50 to-white py-10 md:py-12 lg:py-16 border-b border-neutral-100 overflow-hidden">
          <div className="absolute top-0 right-1/4 w-[500px] h-[500px] bg-emerald-400/5 rounded-full blur-[100px] pointer-events-none"></div>
          <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] bg-blue-400/5 rounded-full blur-[100px] pointer-events-none"></div>
          <PageContainer className="flex flex-col items-center text-center max-w-3xl mx-auto px-6 md:px-12 lg:px-16">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 text-[13px] font-semibold mb-4 shadow-sm border border-emerald-100/50">
              Our Story
            </div>
            <h1 className="font-heading text-2xl md:text-3xl lg:text-4xl font-bold text-neutral-900 mb-4 tracking-tight leading-tight">
              Creating a <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 to-emerald-400">Sustainable</span> Tomorrow
            </h1>
            <p className="font-body text-[15px] md:text-base text-neutral-600 leading-relaxed max-w-xl mx-auto mb-2">
              Circuvo is building a smarter way to recycle — using AI to identify waste, understand its value, connect people with collectors, and turn everyday recycling into measurable environmental impact.
            </p>
          </PageContainer>
        </section>

        {/* MISSION & VISION */}
        <section className="py-10 md:py-12 lg:py-16 bg-stone-50 border-b border-neutral-100">
          <PageContainer className="px-6 md:px-12 lg:px-16 max-w-7xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              
              {/* Mission Card */}
              <div className="bg-white/80 backdrop-blur-sm rounded-[24px] p-6 md:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-neutral-200/60 transition-all duration-300 group relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                <div className="relative z-10">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100/50 text-emerald-600 flex items-center justify-center mb-6 group-hover:scale-105 transition-transform border border-emerald-100/50 shadow-sm">
                    <Target size={28} />
                  </div>
                  <h2 className="font-heading text-xl md:text-2xl lg:text-3xl font-bold text-neutral-900 mb-3 tracking-tight leading-tight">Our Mission</h2>
                  <p className="font-body text-[15px] md:text-base text-neutral-600 leading-relaxed">
                    To create a culture where waste is no longer seen as something to discard, but as a resource worth recovering — inspiring individuals and communities to make more responsible choices for a cleaner future.
                  </p>
                </div>
              </div>

              {/* Vision Card */}
              <div className="bg-white/80 backdrop-blur-sm rounded-[24px] p-6 md:p-8 shadow-[0_8px_30px_rgb(0,0,0,0.04)] hover:shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-neutral-200/60 transition-all duration-300 group relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                <div className="relative z-10">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100/50 text-blue-600 flex items-center justify-center mb-6 group-hover:scale-105 transition-transform border border-blue-100/50 shadow-sm">
                    <Globe size={28} />
                  </div>
                  <h2 className="font-heading text-xl md:text-2xl lg:text-3xl font-bold text-neutral-900 mb-3 tracking-tight leading-tight">Our Vision</h2>
                  <p className="font-body text-[15px] md:text-base text-neutral-600 leading-relaxed">
                    A future where every piece of recoverable waste finds its way back into the cycle of value — creating cleaner communities, stronger recycling systems, and a world where nothing useful is wasted.
                  </p>
                </div>
              </div>

            </div>
          </PageContainer>
        </section>

        {/* GOALS & IMPACT */}
        <section className="py-10 md:py-12 lg:py-16 bg-gradient-to-b from-white to-stone-50 relative overflow-hidden border-t border-neutral-100">
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-[-50%] right-[-10%] w-[500px] h-[500px] bg-blue-400/5 blur-[100px] rounded-full" />
            <div className="absolute bottom-[-50%] left-[-10%] w-[500px] h-[500px] bg-emerald-400/5 blur-[100px] rounded-full" />
          </div>
          <PageContainer className="px-6 md:px-12 lg:px-16 relative z-10 max-w-7xl mx-auto">
            <div className="text-center mb-10 md:mb-12">
              <h2 className="font-heading text-2xl md:text-3xl font-bold text-neutral-900 mb-3 tracking-tight leading-tight">
                Environmental & Community Goals
              </h2>
              <p className="font-body text-[15px] md:text-base text-neutral-600 max-w-2xl mx-auto leading-relaxed">
                Technology is only a tool. Our success is measured by the environmental and community impact we create through a more connected waste recovery system.
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-stone-50 rounded-[20px] p-6 border border-neutral-200 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all group">
                <div className="w-12 h-12 rounded-xl bg-white border border-neutral-100 text-emerald-600 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300 shadow-sm">
                  <Leaf size={24} />
                </div>
                <h3 className="font-heading text-lg md:text-xl font-bold text-neutral-900 mb-2 group-hover:text-emerald-700 transition-colors tracking-tight">Reduce Carbon Emissions</h3>
                <p className="text-sm md:text-[15px] text-neutral-600 leading-relaxed">
                  Circuvo calculates the estimated CO₂ impact of recovered materials, helping users understand the environmental value created through responsible waste recovery and recycling.
                </p>
              </div>
              
              <div className="bg-stone-50 rounded-[20px] p-6 border border-neutral-200 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all group">
                <div className="w-12 h-12 rounded-xl bg-white border border-neutral-100 text-emerald-600 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300 shadow-sm">
                  <Users size={24} />
                </div>
                <h3 className="font-heading text-lg md:text-xl font-bold text-neutral-900 mb-2 group-hover:text-emerald-700 transition-colors tracking-tight">Empower Local Collectors</h3>
                <p className="text-sm md:text-[15px] text-neutral-600 leading-relaxed">
                  Circuvo connects households and businesses with local collectors, making collection more organized and helping collectors participate in the recycling network.
                </p>
              </div>
              
              <div className="bg-stone-50 rounded-[20px] p-6 border border-neutral-200 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all group">
                <div className="w-12 h-12 rounded-xl bg-white border border-neutral-100 text-emerald-600 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300 shadow-sm">
                  <ShieldCheck size={24} />
                </div>
                <h3 className="font-heading text-lg md:text-xl font-bold text-neutral-900 mb-2 group-hover:text-emerald-700 transition-colors tracking-tight">Data Transparency</h3>
                <p className="text-sm md:text-[15px] text-neutral-600 leading-relaxed">
                  Circuvo turns waste activity into measurable data, helping users and partners understand collected materials, their value, and the environmental impact of recovery.
                </p>
              </div>
            </div>
          </PageContainer>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="bg-white py-6 md:py-8 border-t border-neutral-200">
        <PageContainer className="px-6 md:px-12 lg:px-16 max-w-[800px] mx-auto flex flex-col items-center justify-center text-center gap-1.5">
          <span className="font-heading text-[18px] font-bold text-neutral-900 tracking-tight leading-none mb-1 flex items-center">
              <img src="/images/circuvo.png" alt="Circuvo Logo" className="h-6 w-auto rounded-sm mr-2" />
              Circuvo
            </span>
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
