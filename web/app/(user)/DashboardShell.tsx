"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Gift, Home, Leaf, Recycle, Settings, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { DashboardLayout } from "@/components/DashboardLayout";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { NavBar } from "@/components/NavBar";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { PageContainer } from "@/components/PageContainer";
import { SupportHelpButton } from "@/components/SupportHelpSheet";
import { useRequireRole } from "@/lib/auth/AuthContext";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useRequireRole(["USER"], { allowedAccountTypes: ["HOUSEHOLD"] });
  const pathname = usePathname() ?? "";
  const t = useTranslations("nav");
  const locale = useLocale();

  const dashboardNavSections: DashboardNavSection[] = React.useMemo(
    () => [
      {
        section: t("sections.recycling"),
        items: [
          { label: t("home"), href: "/dashboard", icon: Home, active: pathname === "/dashboard" },
          {
            label: t("sellScrap"),
            href: "/dashboard/sell",
            icon: Recycle,
            active: pathname.startsWith("/dashboard/sell"),
          },
          {
            label: t("mySales"),
            href: "/dashboard/pickups",
            icon: ClipboardList,
            active: pathname.startsWith("/dashboard/pickups"),
          },
        ],
      },
      {
        section: t("sections.earnings"),
        items: [
          {
            label: t("money"),
            href: "/dashboard/money",
            icon: Wallet,
            active: pathname.startsWith("/dashboard/money"),
          },
          {
            label: locale === "bn" ? "রিসাইক্লিং প্রভাব" : "Recycling Impact",
            href: "/dashboard/impact",
            icon: Leaf,
            active: pathname.startsWith("/dashboard/impact"),
          },
          {
            label: t("referrals"),
            href: "/dashboard/referrals",
            icon: Gift,
            active: pathname.startsWith("/dashboard/referrals"),
          },
        ],
      },
      {
        section: t("sections.account"),
        items: [
          {
            label: t("settings"),
            href: "/profile",
            icon: Settings,
            active: pathname.startsWith("/profile"),
          },
        ],
      },
    ],
    [t, pathname],
  );

  if (isLoading) {
    return (
      <PageContainer className="flex min-h-[60vh] items-center justify-center py-16">
        <p className="text-body-sm text-neutral-600">{t("loading")}</p>
      </PageContainer>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <DashboardLayout
      bgClassName="bg-[#F8FAF9]"
      tabletSidebarMode="expanded"
      sidebar={
        <DashboardNav
          accent="user"
          roleLabel={t("userPortal")}
          sections={dashboardNavSections}
          tabletSidebarMode="expanded"
          profileLabel={t("settings")}
          profileHref="/profile"
          logoutLabel={t("logout")}
          moreLabel={t("more")}
        />
      }
      header={
        <NavBar
          edgeToEdge
          hideBrandFrom="md"
          brand={
            <Link href="/dashboard" className="flex items-center gap-2 font-brand text-xl font-bold text-[#152822] shrink-0">
              <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={40} className="h-6 w-auto rounded-sm shrink-0" />
              <span className="whitespace-nowrap">Circuvo</span>
            </Link>
          }
          accent="user"
          actions={
            <div className="flex items-center gap-2 sm:gap-2.5">
              <LanguageSwitcher />
              <SupportHelpButton variant="user" />
              <NotificationsPanel />
            </div>
          }
        />
      }
    >
      {children}
    </DashboardLayout>
  );
}
