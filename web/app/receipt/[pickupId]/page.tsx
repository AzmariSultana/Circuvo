"use client";

import * as React from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ReceiptContent } from "@/components/Receipt";
import { HouseholdMain } from "@/components/household/HouseholdMain";
import { useL } from "@/lib/useL";

/** Printable / shareable page for the one shared receipt. */
export default function ReceiptPage() {
  const t = useTranslations("receiptV2");
  const { pickupId } = useParams<{ pickupId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const L = useL();
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (searchParams.get("download") === "true") {
      const timer = setTimeout(() => window.print(), 1200);
      return () => clearTimeout(timer);
    }
  }, [searchParams]);

  const share = async () => {
    const url = window.location.href.split("?")[0];
    if (navigator.share) await navigator.share({ title: t("title"), url }).catch(() => undefined);
    else {
      try {
        await navigator.clipboard?.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        // clipboard blocked: nothing to copy to
      }
    }
  };

  // A shared link opens with no history; Back then goes to the home page instead of doing nothing.
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  return (
    <HouseholdMain as="main" variant="narrow" gapClassName="gap-4" bottomPadClassName="py-6">
      <div className="flex flex-wrap gap-2 print:hidden">
        <button type="button" onClick={goBack} className="min-h-[48px] rounded-lg border-2 border-neutral-300 px-4 text-[16px] font-semibold">
          {t("back")}
        </button>
        <button type="button" onClick={() => window.print()} className="min-h-[48px] rounded-lg bg-primary-700 px-4 text-[16px] font-semibold text-white">
          {t("print")}
        </button>
        <button type="button" onClick={() => void share()} className="min-h-[48px] rounded-lg border-2 border-primary-600 px-4 text-[16px] font-semibold text-primary-800">
          {copied ? L("লিংক কপি হয়েছে", "Link copied") : t("share")}
        </button>
      </div>
      <div className="overflow-hidden rounded-xl border border-neutral-200">
        <ReceiptContent pickupId={pickupId} />
      </div>
    </HouseholdMain>
  );
}
