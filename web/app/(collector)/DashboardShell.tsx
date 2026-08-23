"use client";
import { NavAuthActions } from "@/components/NavAuthActions";
import { NavBar } from "@/components/NavBar";
import { DashboardLayout } from "@/components/DashboardLayout";

import Image from "next/image";
import * as React from "react";
import { Search, User, LayoutDashboard, Briefcase, History, Megaphone, Route, Banknote } from "lucide-react";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { PageContainer } from "@/components/PageContainer";
import { useRequireRole } from "@/lib/auth/AuthContext";
import { getMyProfile, type UserProfile } from "@/lib/api/users";
import { usePathname } from "next/navigation";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useRequireRole(["COLLECTOR"]);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [isProfileLoading, setIsProfileLoading] = React.useState(true);
  const pathname = usePathname();

  const navSections: DashboardNavSection[] = React.useMemo(() => [
    {
      section: "Core",
      items: [
        { label: "Dashboard", href: "/collector", icon: LayoutDashboard, active: pathname === "/collector" },
        { label: "My Route", href: "/collector/route", icon: Route },
        { label: "Find Jobs", href: "/collector/jobs", icon: Search },
      ],
    },
    {
      section: "Records & Billing",
      items: [
        { label: "History", href: "/collector/collection-history", icon: History },
        { label: "Payment History", href: "/collector/payment-history", icon: Banknote },
      ],
    },
    {
      section: "Support & More",
      items: [
        { label: "Complaints", href: "/collector/complaints", icon: Megaphone },
      ],
    }
  ], [pathname]);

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
        <p className="text-body-sm text-neutral-500">Loading…</p>
      </PageContainer>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <DashboardLayout
      bgClassName="bg-[#F5F9FF]"
      sidebar={<DashboardNav accent="collector" roleLabel="COLLECTOR PORTAL" sections={navSections} />}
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
