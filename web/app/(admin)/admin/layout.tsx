"use client";

import { useL } from "@/lib/useL";
import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  LayoutDashboard,
  BarChart3,
  ClipboardList,
  Users,
  Building2,
  Banknote,
  Inbox,
  ShieldAlert,
  Settings, Wallet, Mail, Headset } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { DashboardLayout } from "@/components/DashboardLayout";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { NavBar } from "@/components/NavBar";
import { NavAuthActions } from "@/components/NavAuthActions";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, isLoggingOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const t = useTranslations("adminLayout");
  const L = useL();

  React.useEffect(() => {
    let rafId: number;
    if (!isLoading && !isLoggingOut && pathname !== "/admin/login") {
      if (!user || user.role !== "ADMIN") {
        rafId = requestAnimationFrame(() => router.replace("/admin/login"));
      }
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [user, isLoading, isLoggingOut, pathname, router]);

  if (isLoading) return null;

  // Login page uses a standalone centered card outside the admin sidebar shell.
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  if (!user || user.role !== "ADMIN") {
    return null;
  }

  const isSettingsRoute = pathname.startsWith("/admin/settings");

  const isInboxRoute =
    pathname.startsWith("/admin/inbox") ||
    pathname.startsWith("/admin/complaints");

  const isPeopleRoute = pathname.startsWith("/admin/people") || pathname.startsWith("/admin/collectors");
  const isMoneyRoute = pathname.startsWith("/admin/money") || pathname.startsWith("/admin/payments");

  const navSections: DashboardNavSection[] = [
    {
      items: [
        { label: t("nav.overview"), href: "/admin", icon: LayoutDashboard, active: pathname === "/admin" },
        {
          label: t("nav.analytics"),
          href: "/admin/analytics",
          icon: BarChart3,
          active: pathname.startsWith("/admin/analytics") ? true : undefined,
        },
        {
          label: t("nav.pickups"),
          href: "/admin/pickups",
          icon: ClipboardList,
          active: pathname.startsWith("/admin/pickups") ? true : undefined,
        },
        {
          label: L("কল সেন্টার", "Call center"),
          href: "/admin/call-center",
          icon: Headset,
          active: pathname.startsWith("/admin/call-center") ? true : undefined,
        },
        {
          label: t("nav.people"),
          href: "/admin/people",
          icon: Users,
          active: isPeopleRoute ? true : undefined,
        },
        {
          label: L("ডিলার ও রিসাইক্লার", "Dealers & Recyclers"),
          href: "/admin/dealers",
          icon: Building2,
          active: pathname.startsWith("/admin/dealers") ? true : undefined,
        },
        {
          label: t("nav.money"),
          href: "/admin/money",
          icon: Banknote,
          active: isMoneyRoute ? true : undefined,
        },
        {
          label: t("nav.inbox"),
          href: "/admin/inbox",
          icon: Inbox,
          active: isInboxRoute ? true : undefined,
        },
        {
          label: L("আর্থিক হিসাব", "Finance"),
          href: "/admin/finance",
          icon: Wallet,
          active: pathname.startsWith("/admin/finance") ? true : undefined,
        },
        {
          label: L("অনুরোধ ও বার্তা", "Requests"),
          href: "/admin/requests",
          icon: Mail,
          active: pathname.startsWith("/admin/requests") ? true : undefined,
        },
        {
          label: L("অডিট লগ", "Audit logs"),
          href: "/admin/audit-logs",
          icon: ShieldAlert,
          active: pathname.startsWith("/admin/audit-logs") ? true : undefined,
        },
        {
          label: t("nav.settings"),
          href: "/admin/settings",
          icon: Settings,
          active: isSettingsRoute ? true : undefined,
        },
      ],
    },
  ];

  return (
    <DashboardLayout
      bgClassName="bg-[#F8FAF9] admin-portal-theme"
      tabletSidebarMode="expanded"
      sidebar={
        <DashboardNav
          accent="admin"
          roleLabel={t("portalLabel")}
          sections={navSections}
          tabletSidebarMode="expanded"
          logoutLabel={t("logOut")}
          moreLabel={t("more")}
          profileLabel={t("profileLabel")}
          profileHref="/admin/settings"
        />
      }
      header={
        <NavBar
          edgeToEdge
          hideBrandFrom="md"
          brand={
            <Link href="/admin" className="flex items-center gap-2 font-brand text-xl font-bold text-[#152822] shrink-0">
              <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={40} className="h-6 w-auto rounded-sm shrink-0" />
              <span className="whitespace-nowrap">Circuvo</span>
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
