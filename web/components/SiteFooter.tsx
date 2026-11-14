"use client";

import Link from "next/link";
import { PhoneCall } from "lucide-react";
import { useTranslations } from "next-intl";
import { BrandLogo } from "@/components/BrandLogo";
import { PageContainer } from "@/components/PageContainer";
import { getSupportHotline, getSupportHotlineHref } from "@/lib/support";

export function SiteFooter() {
  const t = useTranslations("home.footer");
  const hotline = getSupportHotline();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[#DFECE5] bg-white py-3.5 md:py-4">
      <PageContainer className="mx-auto max-w-content px-4 sm:px-6 md:px-12 lg:px-16">
        <div className="grid grid-cols-1 items-center gap-2.5 md:grid-cols-[1fr_auto_1fr] md:gap-4">
          {/* Left: Circuvo logo + tagline */}
          <div className="flex flex-col items-center gap-0.5 text-center md:items-start md:text-left">
            <BrandLogo footer className="mb-0 text-[16px]" />
            <p className="text-[13px] text-[#526B62] leading-snug">
              {t("tagline")}
            </p>
          </div>

          {/* Middle: Copyright credit */}
          <p className="text-center text-[13px] font-medium text-[#526B62] md:whitespace-nowrap">
            {t("copyright", { year })}
          </p>

          {/* Right: Helpline pill */}
          <div className="flex justify-center md:justify-end">
            <a
              href={getSupportHotlineHref(hotline)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[#CBEAD9] bg-[#F7FCF9] px-3.5 text-[13px] font-semibold text-[#152822] transition-colors hover:border-[#9FD6BB] hover:bg-[#EFF9F4]"
            >
              <PhoneCall className="h-3.5 w-3.5 shrink-0 text-[#147D64]" aria-hidden="true" />
              <span className="font-medium text-[#526B62]">{t("hotlinePrefix")}</span>
              <span className="font-data font-bold text-[#147D64]">{hotline}</span>
            </a>
          </div>
        </div>
        <nav aria-label={t("links.label")} className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-[#DFECE5] pt-3 text-[13px] text-[#526B62]">
          {(
            [
              ["/for-collectors", "collectors"],
              ["/for-businesses", "businesses"],
              ["/partnerships", "government"],
              ["/contact", "contact"],
              ["/privacy", "privacy"],
              ["/terms", "terms"],
              ["/refund", "refund"],
            ] as const
          ).map(([href, key]) => (
            <Link key={href} href={href} className="min-h-[32px] py-1 hover:text-[#147D64] hover:underline">
              {t(`links.${key}`)}
            </Link>
          ))}
        </nav>
      </PageContainer>
    </footer>
  );
}
