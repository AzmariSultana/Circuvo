"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  Home,
  Megaphone,
  Package,
  Route,
  Search,
  Settings,
  Wallet,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { CollectorMain } from "@/components/collector/CollectorMain";
import { AccountLock } from "@/components/AccountLock";
import { DashboardLayout } from "@/components/DashboardLayout";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NavBar } from "@/components/NavBar";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { SupportHelpButton } from "@/components/SupportHelpSheet";
import { getMyProfile, type UserProfile } from "@/lib/api/users";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { CollectorProfileProvider } from "@/lib/collector/CollectorProfileContext";
import { collectorLockItems, getCollectorLockStatus } from "@/lib/collectorVerification";

const UNLOCKED_PATHS = new Set(["/collector/profile"]);

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useRequireRole(["COLLECTOR"]);
  const [profileState, setProfileState] = React.useState<{
    forUserId: string;
    profile: UserProfile | null;
  } | null>(null);
  const [isRefreshingProfile, setIsRefreshingProfile] = React.useState(false);
  const [refreshTick, setRefreshTick] = React.useState(0);
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const t = useTranslations("collectorNav");

  const navSections: DashboardNavSection[] = React.useMemo(
    () => [
      {
        section: t("core"),
        items: [
          {
            label: t("dashboard"),
            href: "/collector",
            icon: Home,
            active: pathname === "/collector",
          },
          {
            label: t("findJobs"),
            href: "/collector/jobs",
            icon: Search,
            active: pathname.startsWith("/collector/jobs"),
          },
          {
            label: t("myRoute"),
            href: "/collector/route",
            icon: Route,
            active: pathname.startsWith("/collector/route"),
          },
          {
            label: t("paymentHistory"),
            href: "/collector/payment-history",
            icon: Wallet,
            active:
              pathname.startsWith("/collector/payment-history") ||
              pathname.startsWith("/collector/collection-history"),
          },
        ],
      },
      {
        section: t("recordsAndBilling"),
        items: [
          {
            label: t("stock"),
            href: "/collector/stock",
            icon: Package,
            active: pathname.startsWith("/collector/stock"),
          },
          {
            label: t("buyers"),
            href: "/collector/buyers",
            icon: Building2,
            active: pathname.startsWith("/collector/buyers"),
          },
        ],
      },
      {
        section: t("supportAndMore"),
        items: [
          {
            label: t("complaints"),
            href: "/collector/complaints",
            icon: Megaphone,
            active: pathname.startsWith("/collector/complaints"),
          },
          {
            label: t("profile"),
            href: "/collector/profile",
            icon: Settings,
            active: pathname.startsWith("/collector/profile"),
          },
        ],
      },
    ],
    [t, pathname],
  );

  const fetchProfile = React.useCallback(() => {
    if (!user) return;
    setIsRefreshingProfile(true);
    setRefreshTick((n) => n + 1);
  }, [user]);

  React.useEffect(() => {
    if (!user) return;
    let active = true;
    const targetUserId = user.id;
    getMyProfile()
      .then((res) => {
        if (!active) return;
        setProfileState({ forUserId: targetUserId, profile: res.user });
      })
      .catch(() => {
        if (!active) return;
        setProfileState({ forUserId: targetUserId, profile: null });
      })
      .finally(() => {
        if (active) setIsRefreshingProfile(false);
      });
    return () => {
      active = false;
    };
  }, [user, refreshTick]);

  const profile = user && profileState?.forUserId === user.id ? profileState.profile : null;
  const isProfileLoading = Boolean(user) && profileState?.forUserId !== user?.id;

  if (isLoading || isProfileLoading) {
    return (
      <CollectorMain>
        <div role="status" aria-label={t("loading")} className="flex flex-col gap-6 animate-pulse">
          <div className="h-[104px] rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[112px] rounded-2xl border border-neutral-200 bg-white p-5" />
            ))}
          </div>
          <div className="h-[240px] rounded-2xl border border-neutral-200 bg-white p-5" />
        </div>
      </CollectorMain>
    );
  }

  if (!user) {
    return null;
  }

  const lockStatus = getCollectorLockStatus(profile);
  const isLocked = lockStatus !== null && !UNLOCKED_PATHS.has(pathname);

  return (
    <DashboardLayout
      bgClassName="bg-[#F8FAF9]"
      tabletSidebarMode="expanded"
      sidebar={
        <DashboardNav
          accent="collector"
          roleLabel={t("portalLabel")}
          sections={navSections}
          tabletSidebarMode="expanded"
          profileLabel={t("profile")}
          profileHref="/collector/profile"
          logoutLabel={t("logout")}
          moreLabel={t("more")}
        />
      }
      header={
        <NavBar
          edgeToEdge
          hideBrandFrom="md"
          brand={
            <Link href="/collector" className="flex items-center gap-2 font-brand text-xl font-bold text-[#152822] shrink-0">
              <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={40} className="h-6 w-auto rounded-sm shrink-0" />
              <span className="whitespace-nowrap">Circuvo</span>
            </Link>
          }
          accent="collector"
          actions={
            <div className="flex items-center gap-2 sm:gap-2.5">
              <LanguageSwitcher />
              <SupportHelpButton variant="collector" />
              <NotificationsPanel />
            </div>
          }
        />
      }
    >
      {isLocked ? (
        <CollectorMain>
          <AccountLock
            role="collector"
            status={lockStatus!}
            items={collectorLockItems(profile)}
            reason={profile?.collectorProfile?.verificationRejectionReason ?? null}
            onGoToProfile={() => router.push("/collector/profile")}
            onRefresh={fetchProfile}
            isRefreshing={isProfileLoading || isRefreshingProfile}
          />
        </CollectorMain>
      ) : (
        <CollectorProfileProvider
          value={{ profile, isProfileLoading: isProfileLoading || isRefreshingProfile, refetchProfile: fetchProfile }}
        >
          {children}
        </CollectorProfileProvider>
      )}
    </DashboardLayout>
  );
}
