"use client";

import Image from "next/image";
import { Phone, RefreshCw, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/Button";
import { getSupportHotline, getSupportHotlineHref } from "@/lib/support";

export default function OfflinePage() {
  const t = useTranslations("offline");
  const tCommon = useTranslations("common");
  const hotline = getSupportHotline();
  const hotlineHref = getSupportHotlineHref(hotline);

  return (
    <main className="min-h-screen bg-[#F3F8F6] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary-700 border border-primary-200">
          <WifiOff className="h-6 w-6" aria-hidden="true" />
        </div>

        <div className="mb-3 flex items-center justify-center gap-2">
          <Image
            src="/images/circuvo.png"
            alt={tCommon("logoAlt")}
            width={120}
            height={28}
            className="h-6 w-auto rounded-sm"
          />
          <span className="font-bold text-[18px] text-neutral-900">{tCommon("circuvo")}</span>
        </div>

        <h1 className="text-[22px] font-bold text-neutral-900">{t("title")}</h1>
        <p className="mt-2 text-[16px] leading-relaxed text-neutral-700">{t("description")}</p>

        <div className="mt-6 flex flex-col gap-3">
          <Button
            type="button"
            variant="primary"
            fullWidth
            className="min-h-[48px] text-[16px] font-semibold"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="h-5 w-5" aria-hidden="true" />
            <span>{t("retry")}</span>
          </Button>

          <a
            href={hotlineHref}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-neutral-300 bg-white px-4 text-[16px] font-semibold text-neutral-900 hover:bg-neutral-50 transition-colors"
          >
            <Phone className="h-5 w-5 text-primary-700" aria-hidden="true" />
            <span>{t("callHotline", { phone: hotline })}</span>
          </a>
        </div>
      </div>
    </main>
  );
}
