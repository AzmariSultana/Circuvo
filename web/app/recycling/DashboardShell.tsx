"use client";
import { NavAuthActions } from "@/components/NavAuthActions";
import { NavBar } from "@/components/NavBar";
import { DashboardLayout } from "@/components/DashboardLayout";

import * as React from "react";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Store, ClipboardList, Settings, Truck, Megaphone, Banknote } from "lucide-react";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { PageContainer } from "@/components/PageContainer";
import { useRequireRole } from "@/lib/auth/AuthContext";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useRequireRole(["RECYCLING_COMPANY"]);
  const pathname = usePathname();

  const dashboardNavSections: DashboardNavSection[] = React.useMemo(
    () => [
      {
        section: "Core",
        items: [
          { label: "Dashboard", href: "/recycling/dashboard", icon: LayoutDashboard },
          { label: "Marketplace", href: "/recycling/marketplace", icon: Store },
          { label: "My Quotations", href: "/recycling/quotations", icon: ClipboardList },
          { label: "Accepted Collections", href: "/recycling/accepted-collections", icon: Truck },
        ],
      },
      {
        section: "Records & Billing",
        items: [
          { label: "Collection History", href: "/recycling/collection-history", icon: ClipboardList },
          { label: "Payment History", href: "/recycling/payment-history", icon: Banknote },
        ],
      },
      {
        section: "Account & Support",
        items: [
          { label: "Complaints", href: "/recycling/complaints", icon: Megaphone },
          { label: "Settings", href: "/recycling/settings", icon: Settings },
        ],
      },
    ],
    []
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
      sidebar={<DashboardNav accent="recyclingCompany" roleLabel="RECYCLING COMPANY" sections={dashboardNavSections} />}
      header={
        <NavBar
          edgeToEdge
          brand={
            <a href="/" className="flex items-center">
              <img src="/images/circuvo.png" alt="Circuvo Logo" className="h-6 w-auto rounded-sm mr-2" />
              <span>Circuvo</span>
            </a>
          }
          accent="recyclingCompany"
          actions={<NavAuthActions />}
        />
      }
    >
      {children}
    </DashboardLayout>
  );
}
