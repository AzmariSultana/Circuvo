"use client";

import { Button } from "@/components/Button";
import { AlertCircle, CheckCircle2, UserCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { CollectorLockStatus } from "@/lib/collectorVerification";

export function CollectorVerificationLock({
  status,
  rejectionReason,
  onGoToProfile,
  onRefresh,
  isRefreshing,
}: {
  status: CollectorLockStatus;
  rejectionReason?: string | null;
  onGoToProfile: () => void;
  onRefresh: () => void;
  isRefreshing?: boolean;
}) {
  const t = useTranslations("collectorDashboard");

  if (status === "missing") {
    return (
      <section className="max-w-3xl rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col items-start gap-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-role-collector-500/20 bg-role-collector-50 text-role-collector-700">
              <UserCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-heading text-h3 font-bold text-neutral-900">{t("welcome.title")}</h1>
              <p className="mt-1 text-body-sm font-medium text-neutral-600">{t("welcome.subtitle")}</p>
            </div>
          </div>

          <div className="flex w-full flex-col gap-3">
            <div className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
              <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white text-[14px] font-bold text-neutral-800 shadow-sm">
                1
              </div>
              <div>
                <h2 className="text-[15px] font-bold text-neutral-900">{t("welcome.step1Title")}</h2>
                <p className="mt-1 text-[14px] font-medium text-neutral-600">{t("welcome.step1Description")}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
              <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white text-[14px] font-bold text-neutral-800 shadow-sm">
                2
              </div>
              <div>
                <h2 className="text-[15px] font-bold text-neutral-900">{t("welcome.step2Title")}</h2>
                <p className="mt-1 text-[14px] font-medium text-neutral-600">{t("welcome.step2Description")}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
              <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-300 bg-white text-[14px] font-bold text-neutral-800 shadow-sm">
                3
              </div>
              <div>
                <h2 className="text-[15px] font-bold text-neutral-900">{t("welcome.step3Title")}</h2>
                <p className="mt-1 text-[14px] font-medium text-neutral-600">{t("welcome.step3Description")}</p>
              </div>
            </div>
          </div>

          <Button
            size="lg"
            className="min-h-[56px] w-full rounded-xl border-0 bg-role-collector-700 px-6 text-body font-semibold text-white hover:bg-role-collector-900 sm:w-auto"
            onClick={onGoToProfile}
          >
            {t("welcome.goToProfile")}
          </Button>
        </div>
      </section>
    );
  }

  if (status === "rejected") {
    return (
      <section className="max-w-2xl rounded-2xl border border-error-500/30 bg-error-50 p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-error-500/30 bg-white text-error-700">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-heading text-h3 font-bold text-neutral-900">{t("rejected.title")}</h1>
          <p className="mt-2 max-w-md text-body-sm font-medium text-error-700">
            {t("rejected.description")}
          </p>
          {rejectionReason?.trim() && (
            <div className="mt-4 w-full max-w-md rounded-xl border border-error-500/30 bg-white px-4 py-3 text-left">
              <p className="text-[14px] font-bold text-neutral-900">{t("rejected.reasonHeading")}</p>
              <p className="mt-1 text-[14px] font-medium text-error-700">{rejectionReason}</p>
            </div>
          )}
          <Button
            onClick={onGoToProfile}
            className="mt-5 min-h-[48px] rounded-xl border-0 bg-role-collector-700 px-6 text-body-sm font-semibold text-white hover:bg-role-collector-900"
          >
            {t("rejected.fixProfile")}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-2xl rounded-2xl border border-warning-500/30 bg-warning-50 p-6 shadow-sm sm:p-8">
      <div className="flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-warning-500/30 bg-white text-warning-700">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-heading text-h3 font-bold text-neutral-900">{t("pending.title")}</h1>
        <p className="mt-2 max-w-md text-body-sm font-medium text-warning-700">
          {t("pending.description")}
        </p>
        <Button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="mt-5 min-h-[48px] rounded-xl border-0 bg-warning-700 px-6 text-body-sm font-semibold text-white hover:bg-warning-500"
        >
          {t("pending.refreshStatus")}
        </Button>
      </div>
    </section>
  );
}
