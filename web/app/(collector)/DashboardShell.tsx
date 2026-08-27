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
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useRequireRole(["COLLECTOR"]);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [isProfileLoading, setIsProfileLoading] = React.useState(true);
  const pathname = usePathname();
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

  React.useEffect(() => {
    if (user) {
      getMyProfile()
        .then((res) => setProfile(res.user))
        .catch(() => setProfile(null))
        .finally(() => setIsProfileLoading(false));
    } else {
      setIsProfileLoading(false);
    }
  }, [user]);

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

  return (
    <DashboardLayout
      bgClassName="bg-[#F5F9FF]"
      sidebar={<DashboardNav accent="collector" roleLabel={t("portalLabel")} sections={navSections} />}
      header={
        <NavBar
          edgeToEdge
          brand={
            <a href="/" className="flex items-center">
              <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={40} className="h-6 w-auto rounded-sm mr-2" />
              <span>Circuvo</span>
            </a>
          }
          accent="collector"
          actions={<NavAuthActions />}
        />
      }
    >
      {children}
    </DashboardLayout>
  );
}
