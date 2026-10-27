"use client";
import { NavAuthActions } from "@/components/NavAuthActions";
import { NavBar } from "@/components/NavBar";
import { DashboardLayout } from "@/components/DashboardLayout";

import Image from "next/image";
import * as React from "react";
import { Search, User, LayoutDashboard, Briefcase, History, Megaphone, Route, Banknote, Package } from "lucide-react";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { PageContainer } from "@/components/PageContainer";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { getMyProfile, type UserProfile } from "@/lib/api/users";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { CollectorProfileProvider } from "@/lib/collector/CollectorProfileContext";
import { getCollectorLockStatus } from "@/lib/collectorVerification";
import { CollectorVerificationLock } from "@/components/CollectorVerificationLock";

import Link from "next/link";

const UNLOCKED_PATHS = new Set(["/collector/profile"]);

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useRequireRole(["COLLECTOR"]);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [isProfileLoading, setIsProfileLoading] = React.useState(true);
  const pathname = usePathname();
  const router = useRouter();
  const t = useTranslations("collectorNav");

  const navSections: DashboardNavSection[] = React.useMemo(() => [
    {
      section: t("core"),
      items: [
        { label: t("dashboard"), href: "/collector", icon: LayoutDashboard, active: pathname === "/collector" },
        { label: t("stock"), href: "/collector/stock", icon: Package, active: pathname === "/collector/stock" },
        { label: t("myRoute"), href: "/collector/route", icon: Route },
        { label: t("findJobs"), href: "/collector/jobs", icon: Search },
      ],
    },
    {
      section: t("recordsAndBilling"),
      items: [
        { label: t("history"), href: "/collector/collection-history", icon: History },
        { label: t("paymentHistory"), href: "/collector/payment-history", icon: Banknote },
      ],
    },
    {
      section: t("supportAndMore"),
      items: [
        { label: t("complaints"), href: "/collector/complaints", icon: Megaphone },
      ],
    }
  ], [pathname, t]);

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

  if (isLoading || isProfileLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </PageContainer>
    );
  }

  if (!user) {
    return null;
  }

  const lockStatus = getCollectorLockStatus(profile);
  const isLocked = lockStatus !== null && !UNLOCKED_PATHS.has(pathname);

  return (
    <DashboardLayout
      bgClassName="bg-[#F5F9FF]"
      sidebar={<DashboardNav accent="collector" roleLabel={t("portalLabel")} sections={navSections} />}
      header={
        <NavBar
          edgeToEdge
          brand={
            <Link href="/" className="flex items-center">
              <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={40} className="h-6 w-auto rounded-sm mr-2" />
              <span>Circuvo</span>
            </Link>
          }
          accent="collector"
          actions={<NavAuthActions />}
        />
      }
    >
      {isLocked ? (
        <PageContainer className="flex flex-col gap-4 animate-slide-up py-4 md:py-5 lg:py-6 min-h-[calc(100vh-4rem)] font-sans">
          <CollectorVerificationLock
            status={lockStatus!}
            onGoToProfile={() => router.push("/collector/profile")}
            onRefresh={fetchProfile}
            isRefreshing={isProfileLoading}
          />
        </PageContainer>
      ) : (
        <CollectorProfileProvider value={{ profile, isProfileLoading, refetchProfile: fetchProfile }}>
          {children}
        </CollectorProfileProvider>
      )}
    </DashboardLayout>
  );
}
