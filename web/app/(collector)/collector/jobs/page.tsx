"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { getMyProfile, type UserProfile } from "@/lib/api/users";
import { AlertCircle, UserCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { AvailableJobsBoard } from "@/components/AvailableJobsBoard";
import { useTranslations } from "next-intl";

export default function CollectorJobsPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);
  const router = useRouter();
  const t = useTranslations("collectorJobs");
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [isProfileLoading, setIsProfileLoading] = React.useState(true);

  const fetchProfile = React.useCallback(() => {
    setIsProfileLoading(true);
    getMyProfile()
      .then((res) => setProfile(res.user))
      .catch(() => setProfile(null))
      .finally(() => setIsProfileLoading(false));
  }, []);

  React.useEffect(() => {
    if (user) {
      fetchProfile();
    } else {
      setIsProfileLoading(false);
    }
  }, [user, fetchProfile]);

  if (isAuthLoading || isProfileLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </PageContainer>
    );
  }

  if (!user) return null;

  const isApproved = profile?.collectorProfile?.verificationStatus === "APPROVED";
  const hasMissingInfo =
    !profile?.collectorProfile ||
    !profile.collectorProfile.vehicleNumber.trim() ||
    !profile.collectorProfile.licenseNumber.trim() ||
    !profile.collectorProfile.serviceArea?.trim();

  return (
    <PageContainer className="flex flex-col gap-4 animate-slide-up py-4 md:py-5 lg:py-6 min-h-[calc(100vh-4rem)] font-sans">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">{t("title")}</h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("subtitle")}</p>
        </div>
      </div>
      {hasMissingInfo ? (
        <Card className="max-w-3xl bg-white border border-neutral-200 shadow-lg rounded-2xl p-8 lg:p-10">
          <div className="flex flex-col items-center text-center py-8">
            <div className="h-16 w-16 rounded-full bg-neutral-100 flex items-center justify-center mb-4 mx-auto">
              <UserCircle2 className="h-10 w-10 text-neutral-400" />
            </div>
            <h2 className="text-h2 text-neutral-900 mb-2">{t("profileIncomplete.title")}</h2>
            <p className="text-body text-neutral-600 mb-8 max-w-md mx-auto">
              {t("profileIncomplete.description")}
            </p>
            <Button onClick={() => router.push("/collector/profile")}>
              {t("profileIncomplete.completeProfile")}
            </Button>
          </div>
        </Card>
      ) : !isApproved ? (
        <Card className="max-w-2xl bg-amber-50 border border-amber-100 shadow-sm rounded-2xl p-8">
          <div className="flex flex-col items-center text-center py-8">
            <AlertCircle className="h-16 w-16 text-amber-500 mb-4" />
            <h2 className="text-h2 text-warning-900 mb-2">{t("verificationPending.title")}</h2>
            <p className="text-body text-warning-800 mb-8 max-w-md mx-auto">
              {t("verificationPending.description")}
            </p>
            <Button onClick={fetchProfile} disabled={isProfileLoading}>
              {t("verificationPending.checkAgain")}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="flex flex-col gap-4 w-full">
          {/* Marketplace Hero Removed (Moved to top of page) */}

          <section className="w-full">
            <AvailableJobsBoard />
          </section>
        </div>
      )}
    </PageContainer>
  );
}
