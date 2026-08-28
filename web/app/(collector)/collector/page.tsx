"use client";

import * as React from "react";
import { PageContainer } from "@/components/PageContainer";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { getMyProfile, type UserProfile } from "@/lib/api/users";
import { AlertCircle, CheckCircle2, UserCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { ActiveJobTracker } from "@/components/ActiveJobTracker";
import { CollectorStatsChart } from "@/components/CollectorStatsChart";
import { CollectorCircularContribution } from "@/components/CollectorCircularContribution";
import { CollectorTopMetrics } from "@/components/CollectorTopMetrics";
import { CollectorRecentFeedback } from "@/components/CollectorRecentFeedback";
import { listAssignedPickups, type PickupRequestSummary } from "@/lib/api/pickups";
import { useTranslations } from "next-intl";

export default function CollectorDashboardPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);
  const router = useRouter();
  const t = useTranslations("collectorDashboard");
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
    !profile.avatarUrl ||
    !profile.collectorProfile.vehicleNumber.trim() ||
    !profile.collectorProfile.licenseNumber.trim() ||
    !profile.collectorProfile.nidNumber?.trim() ||
    !profile.collectorProfile.presentAddress?.trim() ||
    !profile.collectorProfile.permanentAddress?.trim() ||
    !profile.collectorProfile.serviceArea.trim();

  const isRejected = profile?.collectorProfile?.verificationStatus === "REJECTED";

  return (
    <PageContainer className="flex flex-col gap-4 animate-slide-up bg-[#F8FAFC] -m-4 md:-m-6 p-4 md:p-5 min-h-[calc(100vh-4rem)] font-sans max-w-none">
      <div className="flex justify-between items-end bg-white p-4 rounded-md border border-[#E2E8F0] shadow-sm">
        <div>
          <h1 className="text-lg font-bold text-[#0F172A]">{t("title")}</h1>
          <p className="text-[11px] font-medium text-[#64748B] mt-1">{t("subtitle", { name: profile?.fullName?.split(" ")[0] || t("defaultName") })}</p>
        </div>
      </div>

      {!isApproved ? (
        hasMissingInfo ? (
          <Card className="max-w-3xl bg-white border border-neutral-200 shadow-lg rounded-2xl p-8 lg:p-10">
            <div className="flex flex-col items-start py-2">
              <div className="flex items-center gap-4 mb-8">
                <div className="p-4 bg-primary-100 text-primary-600 rounded-2xl">
                  <UserCircle2 className="h-10 w-10" />
                </div>
                <div>
                  <h2 className="text-h2 text-neutral-900">{t("welcome.title")}</h2>
                  <p className="text-body text-neutral-600 mt-1">{t("welcome.subtitle")}</p>
                </div>
              </div>

              <div className="space-y-4 mb-8 w-full">
                <div className="flex items-start gap-4 p-5 rounded-xl bg-neutral-50 border border-neutral-100">
                  <div className="mt-0.5 h-7 w-7 shrink-0 flex items-center justify-center bg-white border border-neutral-300 text-neutral-500 rounded-full text-sm font-bold shadow-sm">1</div>
                  <div>
                    <h4 className="text-body font-bold text-neutral-900">{t("welcome.step1Title")}</h4>
                    <p className="text-body-sm text-neutral-600 mt-1">{t("welcome.step1Description")}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4 p-5 rounded-xl bg-neutral-50 border border-neutral-100">
                  <div className="mt-0.5 h-7 w-7 shrink-0 flex items-center justify-center bg-white border border-neutral-300 text-neutral-500 rounded-full text-sm font-bold shadow-sm">2</div>
                  <div>
                    <h4 className="text-body font-bold text-neutral-900">{t("welcome.step2Title")}</h4>
                    <p className="text-body-sm text-neutral-600 mt-1">{t("welcome.step2Description")}</p>
                  </div>
                </div>
                <div className="flex items-start gap-4 p-5 rounded-xl bg-neutral-50 border border-neutral-100">
                  <div className="mt-0.5 h-7 w-7 shrink-0 flex items-center justify-center bg-white border border-neutral-300 text-neutral-500 rounded-full text-sm font-bold shadow-sm">3</div>
                  <div>
                    <h4 className="text-body font-bold text-neutral-900">{t("welcome.step3Title")}</h4>
                    <p className="text-body-sm text-neutral-600 mt-1">{t("welcome.step3Description")}</p>
                  </div>
                </div>
              </div>
              <Button size="lg" className="w-full sm:w-auto" onClick={() => router.push("/collector/profile")}>
                {t("welcome.goToProfile")}
              </Button>
            </div>
          </Card>
        ) : isRejected ? (
          <Card className="max-w-2xl bg-error-50 border border-error-100 shadow-sm rounded-2xl p-8">
            <div className="flex flex-col items-center text-center py-8">
              <AlertCircle className="h-16 w-16 text-error-500 mb-4" />
              <h2 className="text-h2 text-error-900 mb-2">{t("rejected.title")}</h2>
              <p className="text-body text-error-800 mb-6 max-w-md mx-auto">
                {t("rejected.description")}
              </p>
              <Button onClick={() => router.push("/collector/profile")} variant="secondary" className="border-error-200 text-error-800 hover:bg-error-100">
                {t("rejected.fixProfile")}
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="max-w-2xl bg-amber-50 border border-amber-100 shadow-sm rounded-2xl p-8">
            <div className="flex flex-col items-center text-center py-8">
              <CheckCircle2 className="h-16 w-16 text-amber-500 mb-4" />
              <h2 className="text-h2 text-warning-900 mb-2">{t("pending.title")}</h2>
              <p className="text-body text-warning-800 mb-8 max-w-md mx-auto">
                {t("pending.description")}
              </p>
              <Button onClick={fetchProfile} disabled={isProfileLoading} className="bg-amber-600 hover:bg-amber-700">
                {t("pending.refreshStatus")}
              </Button>
            </div>
          </Card>
        )
      ) : (
        <div className="flex flex-col gap-4 w-full">
          {/* Welcome Hero Removed (Moved to top of page) */}

          {/* Top Row: Key Metrics */}
          <CollectorTopMetrics 
            averageRating={profile?.collectorProfile?.averageRating ?? null}
            totalRatings={profile?.collectorProfile?.totalRatings ?? 0}
          />

          {/* Analytics Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
            <CollectorStatsChart />
          </div>

          {/* Recent Household Feedback */}
          <CollectorRecentFeedback />

          {/* Circular Contribution */}
          <CollectorCircularContribution />
        </div>
      )}
    </PageContainer>
  );
}
