"use client";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { NavBar } from "@/components/NavBar";
import { DashboardLayout } from "@/components/DashboardLayout";

import Image from "next/image";
import * as React from "react";
import { usePathname } from "next/navigation";
import { ClipboardList, Home, User, Wallet } from "lucide-react";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { PageContainer } from "@/components/PageContainer";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { useTranslations } from "next-intl";

import Link from "next/link";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useRequireRole(["USER"], { allowedAccountTypes: ["HOUSEHOLD"] });
  const pathname = usePathname() ?? "";
  const t = useTranslations("nav");

  // Four tabs, nothing else: every household task lives under one of them.
  const dashboardNavSections: DashboardNavSection[] = React.useMemo(
    () => [
      {
        items: [
          { label: t("home"), href: "/dashboard", icon: Home },
          { label: t("mySales"), href: "/dashboard/pickups", icon: ClipboardList, active: pathname.startsWith("/dashboard/pickups") || pathname === "/dashboard/sell" ? true : undefined },
          { label: t("money"), href: "/dashboard/money", icon: Wallet },
          { label: t("me"), href: "/profile", icon: User },
        ],
      },
    ],
    [t, pathname],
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
      sidebar={<DashboardNav accent="user" roleLabel={t("userPortal")} sections={dashboardNavSections} simpleMobile />}
      header={
        <NavBar
          edgeToEdge
          brand={
            <Link href="/" className="flex items-center">
              <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={40} className="h-6 w-auto rounded-sm mr-2" />
              <span>Circuvo</span>
            </Link>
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
