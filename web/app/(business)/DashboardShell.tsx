"use client";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { NavBar } from "@/components/NavBar";
import { DashboardLayout } from "@/components/DashboardLayout";

import * as React from "react";
import { usePathname } from "next/navigation";
import { ClipboardList, Gift, HandCoins, MapPin, Megaphone, Truck, User, Camera, LayoutDashboard, Users, Package, Banknote } from "lucide-react";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { PageContainer } from "@/components/PageContainer";
import { useRequireRole } from "@/lib/auth/AuthContext";

function isPickupDetailRoute(pathname: string | null, segment: "track" | "offers"): boolean {
  if (!pathname) return false;
  return new RegExp(`^/dashboard/pickups/[^/]+/${segment}$`).test(pathname) ||
    new RegExp(`^/dashboard/bulk-pickups/[^/]+/${segment}$`).test(pathname);
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useRequireRole(["USER"], { allowedAccountTypes: ["BUSINESS"], forbiddenRedirectTo: "/dashboard" });
  const pathname = usePathname();
  const onTrackDetail = isPickupDetailRoute(pathname, "track");
  const onOffersDetail = isPickupDetailRoute(pathname, "offers");

  const dashboardNavSections: DashboardNavSection[] = React.useMemo(
    () => {
      return [
        {
          section: "Core",
          items: [
            { label: "Dashboard", href: "/business/dashboard", icon: LayoutDashboard },
            { label: "Bulk Marketplace", href: "/business/dashboard/marketplace", icon: Package },
          ],
        },
        {
          section: "Records & Billing",
          items: [
            {
              label: "Pickup History",
              href: "/business/dashboard/pickups",
              icon: ClipboardList,
              active: onTrackDetail || onOffersDetail ? true : undefined,
            },
            { label: "Payment History", href: "/business/dashboard/payments", icon: Banknote },
          ],
        },
        {
          section: "Rewards",
          items: [
            { label: "Green Rewards", href: "/business/dashboard/rewards", icon: Gift },
          ],
        },
        {
          section: "Account & Support",
          items: [
            { label: "Profile", href: "/business/profile", icon: User },
            { label: "Complaints", href: "/business/dashboard/complaints", icon: Megaphone },
          ],
        },
      ];
    },
    [onTrackDetail, onOffersDetail]
  );

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-500">Loading…</p>
      </PageContainer>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <DashboardLayout
      sidebar={<DashboardNav accent="business" roleLabel="BUSINESS PORTAL" sections={dashboardNavSections} />}
      header={
        <NavBar
          edgeToEdge
          brand={
            <a href="/" className="flex items-center">
              <img src="/images/circuvo.png" alt="Circuvo Logo" className="h-6 w-auto rounded-sm mr-2" />
              <span>Circuvo</span>
            </a>
          }
          accent="business"
          actions={<NotificationsPanel />}
        />
      }
    >
      {children}
    </DashboardLayout>
  );
}
