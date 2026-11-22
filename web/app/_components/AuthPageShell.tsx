import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { Leaf, Recycle, Globe, CheckCircle2 } from "lucide-react";
import { Icon } from "@/components/Icon";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { landingType } from "@/components/landingType";
export interface AuthPageShellProps {
  title: string;
  subtitle: string;
  banner?: React.ReactNode;
  children: React.ReactNode;
  footerNote: React.ReactNode;
  /** Staff sign-in pages (admin, government) replace the household pitch on the left. */
  aside?: { badge: string; headline: React.ReactNode; intro: string; footer: string };
}

export function AuthPageShell({ title, subtitle, banner, children, footerNote, aside }: AuthPageShellProps) {
  const t = useTranslations("authShell");
  const tCommon = useTranslations("common");
  
  return (
    <main className="min-h-screen w-full flex bg-white">
      {/* Left Column: Branding (Hidden on mobile) */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-[#0B3D31] via-primary-900 to-neutral-900 relative overflow-hidden flex-col justify-between p-12 xl:p-24">
        {/* Abstract Background Effects */}
        <div className="absolute top-0 left-0 -translate-x-1/4 -translate-y-1/4 w-96 h-96 bg-primary-600/30 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 right-0 translate-x-1/4 translate-y-1/4 w-[500px] h-[500px] bg-emerald-500/20 rounded-full blur-[120px] pointer-events-none" />
        
        {/* Top: Logo */}
        <div className="relative z-10">
          <Link href="/" className="flex items-center gap-2 text-white hover:opacity-90 transition-opacity">

            <span className="font-heading text-2xl font-bold tracking-tight flex items-center">
              <Image src="/images/circuvo.png" alt={tCommon("logoAlt")} width={200} height={40} className="h-6 w-auto rounded-sm mr-2" />
              {tCommon("circuvo")}
            </span>
          </Link>
        </div>

        {/* Middle: Value Proposition */}
        {aside ? (
          <div className="relative z-10 my-auto py-12">
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-sm font-semibold text-primary-200">
              <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-primary-300" />
              {aside.badge}
            </span>
            <h1 className={`mb-6 text-balance ${landingType.pageTitle} !text-white`}>{aside.headline}</h1>
            <p className={`max-w-lg text-pretty ${landingType.pageIntro} !text-neutral-300`}>{aside.intro}</p>
          </div>
        ) : (
        <div className="relative z-10 my-auto py-12">
          <h1 className={`mb-6 text-balance ${landingType.pageTitle} !text-white`}>
            {t.rich("headline", {
              highlight: (chunks) => <span className="text-primary-300">{chunks}</span>
            })}
          </h1>
          <p className={`max-w-lg mb-8 text-pretty ${landingType.pageIntro} !text-neutral-300`}>
            {t("paragraph1")}
          </p>
          <p className={`max-w-lg border-t border-white/10 pt-6 font-semibold ${landingType.pageIntro} !text-white`}>
            {t("paragraph2")}
          </p>
        </div>
        )}

        {/* Bottom: Environmental impact or footer */}
        <div className="relative z-10 flex items-center gap-3 text-neutral-400 text-sm font-medium">
          <Icon icon={Globe} size="sm" className="text-primary-500" />
          <span>{aside?.footer ?? t("footer")}</span>
        </div>
      </div>

      {/* Right Column: Form */}
      <div className="flex-1 flex flex-col px-6 py-12 sm:px-12 lg:px-24 xl:px-32 relative overflow-y-auto h-screen">
        {/* Mobile Logo */}
        <div className="absolute top-8 left-6 sm:left-12 lg:hidden">
          <Link href="/" className="flex items-center gap-2 text-neutral-900">

            <span className="font-heading text-xl font-bold tracking-tight flex items-center">
              <Image src="/images/circuvo.png" alt={tCommon("logoAlt")} width={200} height={40} className="h-6 w-auto rounded-sm mr-2" />
              {tCommon("circuvo")}
            </span>
          </Link>
        </div>
        
        {/* Language Switcher */}
        <div className="absolute top-8 right-6 sm:right-12 z-20">
          <div className="flex items-center p-1 bg-white border border-neutral-200 rounded-full shadow-sm">
            <LanguageSwitcher className="text-neutral-700 hover:text-neutral-900 hover:bg-neutral-50 transition-colors" />
          </div>
        </div>

        <div className="w-full max-w-[480px] mx-auto mt-16 lg:mt-auto mb-auto">
          <div className="mb-8">
            <h2 className={landingType.sectionTitle}>{title}</h2>
            <p className={`mt-2 ${landingType.sectionSubtitle}`}>{subtitle}</p>
          </div>

          {banner && <div className="mb-6">{banner}</div>}

          <div className="mt-2">
            {children}
          </div>

          <div className="mt-8 text-center">
            <p className="text-sm text-neutral-500 font-medium">{footerNote}</p>
          </div>
        </div>
      </div>
    </main>
  );
}
