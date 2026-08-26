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
import { RoutePlannerView } from "@/components/RoutePlannerView";
import { useTranslations } from "next-intl";

export default function CollectorRoutePage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);
  const router = useRouter();
  const t = useTranslations("collectorRoute");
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
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16 bg-transparent">
        <p className="text-body-sm text-neutral-500 font-medium">{t("loading")}</p>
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
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
      />

      {hasMissingInfo ? (
        <Card className="max-w-xl bg-white border border-neutral-200 shadow-sm rounded-xl p-8">
          <div className="flex flex-col items-center text-center py-4">
            <div className="h-12 w-12 rounded-full bg-neutral-100 flex items-center justify-center mb-4">
              <UserCircle2 className="h-6 w-6 text-neutral-400" />
            </div>
            <h2 className="text-lg font-semibold text-[#1A1A1A] mb-2">{t("profileIncomplete.title")}</h2>
            <p className="text-sm text-neutral-500 mb-6 max-w-sm mx-auto">
              {t("profileIncomplete.description")}
            </p>
            <Button onClick={() => router.push("/collector/profile")} className="bg-role-collector-500 hover:bg-role-collector-700 text-white border-0">
              {t("profileIncomplete.completeProfile")}
            </Button>
          </div>
        </Card>
      ) : !isApproved ? (
        <Card className="max-w-xl bg-white border border-amber-200 shadow-sm rounded-xl p-8 mt-4">
          <div className="flex flex-col items-center text-center py-4">
            <div className="h-12 w-12 rounded-full bg-amber-50 flex items-center justify-center mb-4">
              <AlertCircle className="h-6 w-6 text-amber-500" />
            </div>
            <h2 className="text-lg font-semibold text-[#1A1A1A] mb-2">{t("verificationPending.title")}</h2>
            <p className="text-sm text-neutral-500 mb-6 max-w-sm mx-auto">
              {t("verificationPending.description")}
            </p>
            <Button onClick={fetchProfile} disabled={isProfileLoading} variant="secondary" className="border-neutral-200">
              {t("verificationPending.checkAgain")}
            </Button>
          </div>
        </Card>
      ) : (
        <div className="w-full">
          <RoutePlannerView />
        </div>
      )}
    </PageContainer>
  );
}
