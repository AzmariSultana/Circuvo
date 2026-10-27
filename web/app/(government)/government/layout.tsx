"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/AuthContext";
import { DashboardLayout } from "@/components/DashboardLayout";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { NavBar } from "@/components/NavBar";
import { NavAuthActions } from "@/components/NavAuthActions";
import { ForcePasswordChangeOverlay } from "@/components/ForcePasswordChangeOverlay";
import {
  BarChart3, 
  Map, 
  PieChart, 
  FileText, 
  Leaf, 
  Settings, 
  LogOut,
  LayoutDashboard,
  Archive
} from "lucide-react";

export default function GovernmentLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    let rafId: number;
    if (!isLoading && pathname !== "/government/login") {
      if (!user || user.role !== "GOVERNMENT") {
        rafId = requestAnimationFrame(() => router.replace("/government/login"));
      }
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [user, isLoading, pathname, router]);

  const navSections: DashboardNavSection[] = React.useMemo(() => [
    {
      section: "Analytics Portal",
      items: [
        { label: "Dashboard", href: "/government", icon: LayoutDashboard, active: pathname === "/government" },
        { label: "Waste analysis", href: "/government/categories", icon: PieChart },
        { label: "Waste Handover", href: "/government/handovers", icon: Archive },
        { label: "Waste Hotspots", href: "/government/hotspots", icon: Map },
        { label: "Sustainability", href: "/government/sustainability", icon: Leaf },
        { label: "Reports", href: "/government/reports", icon: FileText },
      ],
    },
  ], [pathname]);

  if (isLoading) return null;

  // Don't render the sidebar/header on the login page itself
  if (pathname === "/government/login") {
    return <>{children}</>;
  }

  return (
    <>
      {user?.role === "GOVERNMENT" && user.mustChangePassword && <ForcePasswordChangeOverlay />}
      <DashboardLayout
        bgClassName="bg-white"
        sidebar={
          <DashboardNav
            accent="government"
            roleLabel={
              user?.cityCorporation === "DNCC"
                ? "Dhaka North City Corporation Government"
                : user?.cityCorporation === "DSCC"
                ? "Dhaka South City Corporation Government"
                : "Government Portal"
            }
            sections={navSections}
          />
        }
        header={
          <NavBar
            edgeToEdge
            brand={
              <Link href="/" className="flex items-center">
                <Image src="/images/circuvo.png" alt="Circuvo Logo" width={200} height={40} className="h-6 w-auto rounded-sm mr-2" />
                <span>Circuvo</span>
              </Link>
            }
            accent="government"
            actions={<NavAuthActions />}
          />
        }
      >
        <div className="p-6 md:p-8 max-w-[1600px] mx-auto w-full min-h-screen">
          {children}
        </div>
      </DashboardLayout>
    </>
  );
}
