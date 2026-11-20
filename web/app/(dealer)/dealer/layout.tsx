"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ClipboardCheck,
  Home,
  PackageSearch,
  Settings, Warehouse, Users, BarChart3 } from "lucide-react";
import { useLocale } from "next-intl";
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
  const locale = useLocale();

  const navSections: DashboardNavSection[] = React.useMemo(
    () => [
      {
        section: locale === "bn" ? "বাণিজ্যিক রিসাইক্লিং" : "COMMERCIAL RECYCLING",
        items: [
          {
            label: locale === "bn" ? "ড্যাশবোর্ড" : "Dashboard",
            href: "/dealer",
            icon: Home,
            active: pathname === "/dealer",
          },
          {
            label: locale === "bn" ? "উপলব্ধ সরবরাহ" : "Available Supply",
            href: "/dealer/supply",
            icon: PackageSearch,
            active: pathname.startsWith("/dealer/supply"),
          },
          {
            label: locale === "bn" ? "ক্রয় ও লেনদেন" : "Purchase Requests",
            href: "/dealer/transactions",
            icon: ClipboardCheck,
            active: pathname.startsWith("/dealer/transactions"),
          },
          {
            label: locale === "bn" ? "মজুদ" : "Inventory",
            href: "/dealer/inventory",
            icon: Warehouse,
            active: pathname.startsWith("/dealer/inventory"),
          },
          {
            label: locale === "bn" ? "সরবরাহকারী" : "Suppliers",
            href: "/dealer/suppliers",
            icon: Users,
            active: pathname.startsWith("/dealer/suppliers"),
          },
          {
            label: locale === "bn" ? "রিপোর্ট" : "Reports",
            href: "/dealer/reports",
            icon: BarChart3,
            active: pathname.startsWith("/dealer/reports"),
          },
        ],
      },
      {
        section: locale === "bn" ? "প্রতিষ্ঠান ও দর" : "BUSINESS & PRICING",
        items: [
          {
            label: locale === "bn" ? "ক্রয় দর ও প্রোফাইল" : "Buying Rates & Profile",
            href: "/dealer/profile",
            icon: Settings,
            active: pathname.startsWith("/dealer/profile"),
          },
        ],
      },
    ],
    [pathname, locale],
  );

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-600">{L("রিসাইক্লার পোর্টাল খুলছে…", "Loading Recycler Portal...")}</p>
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
          roleLabel={locale === "bn" ? "ডিলার / রিসাইক্লার" : "Recycler / Dealer"}
          sections={navSections}
          tabletSidebarMode="expanded"
          profileLabel={locale === "bn" ? "প্রোফাইল" : "Business Profile"}
          profileHref="/dealer/profile"
          logoutLabel={locale === "bn" ? "লগআউট" : "Sign out"}
          moreLabel={locale === "bn" ? "আরও" : "More"}
        />
      }
      header={
        <NavBar
          edgeToEdge
          hideBrandFrom="md"
          brand={
            <Link href="/dealer" className="flex items-center gap-2 font-brand text-xl font-bold text-[#152822] shrink-0">
              <Image src="/images/circuvo.png" alt={L("সার্কুভো লোগো", "Circuvo Logo")} width={200} height={40} className="h-6 w-auto rounded-sm shrink-0" />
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
