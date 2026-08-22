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
import { CollectorRatingsPanel } from "@/components/CollectorRatingsPanel";
import { CollectorStatsChart } from "@/components/CollectorStatsChart";
import { listAssignedPickups, type PickupRequestSummary } from "@/lib/api/pickups";

export default function CollectorDashboardPage() {
  const { user, isLoading: isAuthLoading } = useRequireRole(["COLLECTOR"]);
  const router = useRouter();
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
        <p className="text-body-sm text-neutral-500">Loading…</p>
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
    <PageContainer className="py-8 lg:py-10 max-w-6xl">
      <PageHeader 
        title="Dashboard" 
        subtitle={`Welcome back, ${profile?.fullName?.split(" ")[0] || "Collector"}! Here is your performance hub. Check your latest reputation feedback and track the waste you've collected.`} 
      />

      {!isApproved ? (
        hasMissingInfo ? (
          <Card className="max-w-3xl bg-white border border-neutral-200 shadow-lg rounded-2xl p-8 lg:p-10">
            <div className="flex flex-col items-start py-2">
              <div className="flex items-center gap-4 mb-8">
                <div className="p-4 bg-primary-100 text-primary-600 rounded-2xl">
                  <UserCircle2 className="h-10 w-10" />
                </div>
                <div>
                  <h2 className="text-h2 text-neutral-900">Welcome to Circuvo!</h2>
                  <p className="text-body text-neutral-600 mt-1">Let's get your collector account verified.</p>
                </div>
              </div>
              
              <div className="space-y-4 mb-8 w-full">
                <div className="flex items-start gap-4 p-5 rounded-xl bg-neutral-50 border border-neutral-100">
                  <div className="mt-0.5 h-7 w-7 shrink-0 flex items-center justify-center bg-white border border-neutral-300 text-neutral-500 rounded-full text-sm font-bold shadow-sm">1</div>
                  <div>
                    <h4 className="text-body font-bold text-neutral-900">Upload a profile picture</h4>
                    <p className="text-body-sm text-neutral-600 mt-1">This helps households verify who is picking up their waste.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4 p-5 rounded-xl bg-neutral-50 border border-neutral-100">
                  <div className="mt-0.5 h-7 w-7 shrink-0 flex items-center justify-center bg-white border border-neutral-300 text-neutral-500 rounded-full text-sm font-bold shadow-sm">2</div>
                  <div>
                    <h4 className="text-body font-bold text-neutral-900">Provide ID & vehicle details</h4>
                    <p className="text-body-sm text-neutral-600 mt-1">Enter your 10-digit NID, addresses, and your driver/vehicle licenses.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4 p-5 rounded-xl bg-neutral-50 border border-neutral-100">
                  <div className="mt-0.5 h-7 w-7 shrink-0 flex items-center justify-center bg-white border border-neutral-300 text-neutral-500 rounded-full text-sm font-bold shadow-sm">3</div>
                  <div>
                    <h4 className="text-body font-bold text-neutral-900">Set your service area</h4>
                    <p className="text-body-sm text-neutral-600 mt-1">Choose a base location and a coverage radius so you receive the right pickup requests.</p>
                  </div>
                </div>
              </div>
              <Button size="lg" className="w-full sm:w-auto" onClick={() => router.push("/collector/profile")}>
                Go to Profile Settings
              </Button>
            </div>
          </Card>
        ) : isRejected ? (
          <Card className="max-w-2xl bg-error-50 border border-error-100 shadow-sm rounded-2xl p-8">
            <div className="flex flex-col items-center text-center py-8">
              <AlertCircle className="h-16 w-16 text-error-500 mb-4" />
              <h2 className="text-h2 text-error-900 mb-2">Verification Rejected</h2>
              <p className="text-body text-error-800 mb-6 max-w-md mx-auto">
                Your profile verification was rejected by an admin. Please check the rejection reason on your profile page and correct your details.
              </p>
              <Button onClick={() => router.push("/collector/profile")} variant="secondary" className="border-error-200 text-error-800 hover:bg-error-100">
                Fix My Profile
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="max-w-2xl bg-amber-50 border border-amber-100 shadow-sm rounded-2xl p-8">
            <div className="flex flex-col items-center text-center py-8">
              <CheckCircle2 className="h-16 w-16 text-amber-500 mb-4" />
              <h2 className="text-h2 text-warning-900 mb-2">Verification in progress</h2>
              <p className="text-body text-warning-800 mb-8 max-w-md mx-auto">
                Thank you for completing your profile! An admin is currently reviewing your details. Check back here once your account has been approved.
              </p>
              <Button onClick={fetchProfile} disabled={isProfileLoading} className="bg-amber-600 hover:bg-amber-700">
                Refresh Status
              </Button>
            </div>
          </Card>
        )
      ) : (
        <div className="flex flex-col gap-8 w-full max-w-6xl">
          {/* Welcome Hero Removed (Moved to top of page) */}

          {/* Bento Grid Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-max">
            <CollectorRatingsPanel 
              averageRating={profile?.collectorProfile?.averageRating ?? null}
              totalRatings={profile?.collectorProfile?.totalRatings ?? 0}
            />
            <CollectorStatsChart />
          </div>
        </div>
      )}
    </PageContainer>
  );
}
