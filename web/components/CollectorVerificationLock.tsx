"use client";

import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { AlertCircle, CheckCircle2, UserCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CollectorLockStatus } from "@/lib/collectorVerification";

export function CollectorVerificationLock({
  status,
  onGoToProfile,
  onRefresh,
  isRefreshing,
}: {
  status: CollectorLockStatus;
  onGoToProfile: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}) {
  const t = useTranslations("collectorDashboard");

  if (status === "missing") {
    return (
      <Card className="max-w-3xl bg-white border border-[#E2E8F0] shadow-sm rounded-md p-5 md:p-6">
        <div className="flex flex-col items-start py-1">
          <div className="flex items-center gap-3 mb-5">
            <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-md bg-role-collector-50 text-role-collector-700 border border-role-collector-500/20">
              <UserCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#0F172A]">{t("welcome.title")}</h2>
              <p className="text-[11px] font-medium text-[#64748B] mt-0.5">{t("welcome.subtitle")}</p>
            </div>
          </div>

          <div className="space-y-3 mb-5 w-full">
            <div className="flex items-start gap-3 p-4 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="mt-0.5 h-6 w-6 shrink-0 flex items-center justify-center bg-white border border-[#CBD5E1] text-[#64748B] rounded-full text-[11px] font-bold shadow-sm">1</div>
              <div>
                <h4 className="text-[12px] font-bold text-[#0F172A]">{t("welcome.step1Title")}</h4>
                <p className="text-[11px] font-medium text-[#64748B] mt-0.5">{t("welcome.step1Description")}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-4 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="mt-0.5 h-6 w-6 shrink-0 flex items-center justify-center bg-white border border-[#CBD5E1] text-[#64748B] rounded-full text-[11px] font-bold shadow-sm">2</div>
              <div>
                <h4 className="text-[12px] font-bold text-[#0F172A]">{t("welcome.step2Title")}</h4>
                <p className="text-[11px] font-medium text-[#64748B] mt-0.5">{t("welcome.step2Description")}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 p-4 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="mt-0.5 h-6 w-6 shrink-0 flex items-center justify-center bg-white border border-[#CBD5E1] text-[#64748B] rounded-full text-[11px] font-bold shadow-sm">3</div>
              <div>
                <h4 className="text-[12px] font-bold text-[#0F172A]">{t("welcome.step3Title")}</h4>
                <p className="text-[11px] font-medium text-[#64748B] mt-0.5">{t("welcome.step3Description")}</p>
              </div>
            </div>
          </div>
          <Button size="lg" className="w-full sm:w-auto bg-role-collector-500 hover:bg-role-collector-700 text-white border-0" onClick={onGoToProfile}>
            {t("welcome.goToProfile")}
          </Button>
        </div>
      </Card>
    );
  }

  if (status === "rejected") {
    return (
      <Card className="max-w-2xl bg-error-50 border border-error-100 shadow-sm rounded-md p-5 md:p-6">
        <div className="flex flex-col items-center text-center py-4">
          <div className="h-10 w-10 flex items-center justify-center rounded-md bg-error-100 text-error-600 border border-error-200 mb-3">
            <AlertCircle className="h-5 w-5" />
          </div>
          <h2 className="text-[15px] font-bold text-error-900 mb-1">{t("rejected.title")}</h2>
          <p className="text-[11px] font-medium text-error-800 mb-4 max-w-md mx-auto">
            {t("rejected.description")}
          </p>
          <Button onClick={onGoToProfile} variant="secondary" className="border-error-200 text-error-800 hover:bg-error-100">
            {t("rejected.fixProfile")}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl bg-amber-50 border border-amber-100 shadow-sm rounded-md p-5 md:p-6">
      <div className="flex flex-col items-center text-center py-4">
        <div className="h-10 w-10 flex items-center justify-center rounded-md bg-amber-100 text-amber-600 border border-amber-200 mb-3">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <h2 className="text-[15px] font-bold text-warning-900 mb-1">{t("pending.title")}</h2>
        <p className="text-[11px] font-medium text-warning-800 mb-4 max-w-md mx-auto">
          {t("pending.description")}
        </p>
        <Button onClick={onRefresh} disabled={isRefreshing} className="bg-amber-600 hover:bg-amber-700">
          {t("pending.refreshStatus")}
        </Button>
      </div>
    </Card>
  );
}
