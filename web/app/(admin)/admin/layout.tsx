"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { DashboardLayout } from "@/components/DashboardLayout";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { NavBar } from "@/components/NavBar";
import { NavAuthActions } from "@/components/NavAuthActions";
import {
  LayoutDashboard,
  Users,
  CircleDollarSign,
  Megaphone,
  ScanSearch,
  Banknote,
  MessageSquare,
  Building2,
} from "lucide-react";
import { useTranslations } from "next-intl";

import Link from "next/link";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("adminLayout");

  React.useEffect(() => {
    let rafId: number;
    if (!isLoading && pathname !== "/admin/login") {
      if (!user || user.role !== "ADMIN") {
        rafId = requestAnimationFrame(() => router.replace("/admin/login"));
      }
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [user, isLoading, pathname, router]);

  if (isLoading) return null;

  // The login page has its own centered card layout — don't wrap it in the
  // authenticated sidebar shell.
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  if (!user || user.role !== "ADMIN") {
    return null;
  }

  const navSections: DashboardNavSection[] = [
    {
      items: [
        { label: t("nav.overview"), href: "/admin", icon: LayoutDashboard, active: pathname === "/admin" },
        { label: t("nav.collectors"), href: "/admin/collectors", icon: Users },
        { label: t("nav.governmentAccounts"), href: "/admin/government-accounts", icon: Building2 },
        { label: t("nav.marketPrices"), href: "/admin/market-prices", icon: CircleDollarSign },
      ],
    },
    {
      section: t("sections.operations"),
      items: [
        { label: t("nav.complaints"), href: "/admin/complaints", icon: Megaphone },
        { label: t("nav.wasteAnalysis"), href: "/admin/waste-analysis", icon: ScanSearch },
        { label: t("nav.payments"), href: "/admin/payments", icon: Banknote },
        { label: t("nav.feedback"), href: "/admin/feedback", icon: MessageSquare },
      ],
    },
  ];

  return (
    <DashboardLayout
      bgClassName="bg-[#F7F5FC] admin-portal-theme"
      sidebar={<DashboardNav accent="admin" roleLabel={t("portalLabel")} sections={navSections} />}
      header={
        <NavBar
          edgeToEdge
          brand={
            <Link href="/" className="flex items-center">
              <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={40} className="h-6 w-auto rounded-sm mr-2" />
              <span className="font-bold text-lg text-role-admin-700">Circuvo</span>
            </Link>
          }
          accent="admin"
          actions={<NavAuthActions />}
        />
      }
    >
      {children}
    </DashboardLayout>
  );
}
