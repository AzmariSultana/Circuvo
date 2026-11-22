"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardCheck,
  Home,
  PackageSearch,
  Settings, Warehouse, Users, BarChart3 } from "lucide-react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NavBar } from "@/components/NavBar";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { PageContainer } from "@/components/PageContainer";
import { useRequireRole } from "@/lib/auth/AuthContext";

export default function DealerPortalLayout({ children }: { children: React.ReactNode }) {
  const L = useL();
  const { user, isLoading } = useRequireRole(["DEALER"]);
  const pathname = usePathname() ?? "";

  const navSections: DashboardNavSection[] = React.useMemo(
    () => [
      {
        section: L("কেনাকাটা", "Buying"),
        items: [
          {
            label: L("হোম", "Home"),
            href: "/dealer",
            icon: Home,
            active: pathname === "/dealer",
          },
          {
            label: L("কালেক্টরদের মাল", "Available scrap"),
            href: "/dealer/supply",
            icon: PackageSearch,
            active: pathname.startsWith("/dealer/supply"),
          },
          {
            label: L("কেনার অনুরোধ", "Purchase requests"),
            href: "/dealer/transactions",
            icon: ClipboardCheck,
            active: pathname.startsWith("/dealer/transactions"),
          },
          {
            label: L("মজুদ", "Inventory"),
            href: "/dealer/inventory",
            icon: Warehouse,
            active: pathname.startsWith("/dealer/inventory"),
          },
        ],
      },
      {
        section: L("ব্যবসা", "Business"),
        items: [
          {
            label: L("সরবরাহকারী", "Suppliers"),
            href: "/dealer/suppliers",
            icon: Users,
            active: pathname.startsWith("/dealer/suppliers"),
          },
          {
            label: L("রিপোর্ট", "Reports"),
            href: "/dealer/reports",
            icon: BarChart3,
            active: pathname.startsWith("/dealer/reports"),
          },
          {
            label: L("দর ও প্রোফাইল", "Rates & profile"),
            href: "/dealer/profile",
            icon: Settings,
            active: pathname.startsWith("/dealer/profile"),
          },
        ],
      },
    ],
    [pathname, L],
  );

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-600">{L("ডিলার পোর্টাল খুলছে…", "Loading dealer portal…")}</p>
      </PageContainer>
    );
  }

  if (!user) return null;

  return (
    <DashboardLayout
      bgClassName="bg-[#F8FAF9]"
      tabletSidebarMode="expanded"
      sidebar={
        <DashboardNav
          accent="dealer"
          roleLabel={L("ডিলার পোর্টাল", "Dealer portal")}
          sections={navSections}
          tabletSidebarMode="expanded"
          profileLabel={L("প্রোফাইল", "Profile")}
          profileHref="/dealer/profile"
          logoutLabel={L("লগ আউট", "Log out")}
          moreLabel={L("আরও", "More")}
        />
      }
      header={
        <NavBar
          edgeToEdge
          hideBrandFrom="md"
          brand={
            <Link href="/dealer" className="flex items-center gap-2 font-brand text-xl font-bold text-[#152822] shrink-0">
              <Image src="/images/circuvo.png" alt={L("সার্কুভো লোগো", "Circuvo logo")} width={200} height={40} className="h-6 w-auto rounded-sm shrink-0" />
              <span className="whitespace-nowrap">Circuvo</span>
            </Link>
          }
          accent="dealer"
          actions={
            <div className="flex items-center gap-2 sm:gap-2.5">
              <LanguageSwitcher />
              <NotificationsPanel />
            </div>
          }
        />
      }
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 flex flex-col gap-6">
        {children}
      </div>
    </DashboardLayout>
  );
}
