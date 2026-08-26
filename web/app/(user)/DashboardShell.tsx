"use client";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { NavBar } from "@/components/NavBar";
import { DashboardLayout } from "@/components/DashboardLayout";

import Image from "next/image";
import * as React from "react";
import { usePathname } from "next/navigation";
import { ClipboardList, Gift, HandCoins, MapPin, Megaphone, Truck, User, Camera, LayoutDashboard, Users, Package, BadgeCheck, Banknote, Activity, MessageSquareWarning } from "lucide-react";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { PageContainer } from "@/components/PageContainer";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useTranslations } from "next-intl";

function isPickupDetailRoute(pathname: string | null, segment: "track" | "offers"): boolean {
  if (!pathname) return false;
  return new RegExp(`^/dashboard/pickups/[^/]+/${segment}$`).test(pathname) ||
    new RegExp(`^/dashboard/bulk-pickups/[^/]+/${segment}$`).test(pathname);
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useRequireRole(["USER"], { allowedAccountTypes: ["HOUSEHOLD"] });
  const pathname = usePathname();
  const onTrackDetail = isPickupDetailRoute(pathname, "track");
  const onOffersDetail = isPickupDetailRoute(pathname, "offers");
  const t = useTranslations("nav");

  const dashboardNavSections: DashboardNavSection[] = React.useMemo(
    () => {
      const navSections: DashboardNavSection[] = [
        {
          items: [
            { label: t("dashboard"), href: "/dashboard", icon: LayoutDashboard },
            { label: t("smartPickup"), href: "/dashboard/analyze", icon: Truck, active: (pathname === "/dashboard/pickups/new" || pathname === "/dashboard/analyze") ? true : undefined },
            { label: t("activePickups"), href: "/dashboard/active-pickups", icon: Activity, active: onTrackDetail || onOffersDetail ? true : undefined },
            { label: t("visionAI"), href: "/waste-analysis", icon: Camera },
            { label: t("collectors"), href: "/dashboard/collectors", icon: BadgeCheck },
          ],
        },
        {
          section: t("recordsAndBilling"),
          items: [
            { label: t("pickupHistory"), href: "/dashboard/pickups", icon: ClipboardList, active: pathname === "/dashboard/pickups/new" ? false : undefined },
            { label: t("paymentHistory"), href: "/dashboard/payments", icon: Banknote },
          ],
        },
        {
          section: t("rewards"),
          items: [
            { label: t("greenRewards"), href: "/dashboard/rewards", icon: Gift },
            { label: t("referralProgram"), href: "/referrals", icon: Users },
          ],
        },
        {
          section: t("supportAndMore"),
          items: [
            { label: t("complaints"), href: "/dashboard/complaints", icon: MessageSquareWarning },
          ],
        },
      ];
      return navSections;
    },
    [onTrackDetail, onOffersDetail, t, pathname]
  );

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">{t("loading")}</p>
      </PageContainer>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <DashboardLayout
      bgClassName="bg-[#F3F8F6]"
      sidebar={<DashboardNav accent="user" roleLabel={t("userPortal")} sections={dashboardNavSections} />}
      header={
        <NavBar
          edgeToEdge
          brand={
            <a href="/" className="flex items-center">
              <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={40} className="h-6 w-auto rounded-sm mr-2" />
              <span>Circuvo</span>
            </a>
          }
          accent="user"
          actions={<NotificationsPanel />}
        />
      }
    >
      {children}
    </DashboardLayout>
  );
}
