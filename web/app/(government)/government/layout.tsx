"use client";

import { useL } from "@/lib/useL";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Archive,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Map,
  PieChart,
  Truck, Warehouse, Handshake } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { DashboardLayout } from "@/components/DashboardLayout";
import { DashboardNav, type DashboardNavSection } from "@/components/DashboardNav";
import { NavBar } from "@/components/NavBar";
import { NavAuthActions } from "@/components/NavAuthActions";
import { ForcePasswordChangeOverlay } from "@/components/ForcePasswordChangeOverlay";

export default function GovernmentLayout({ children }: { children: React.ReactNode }) {
  const L = useL();
  const { user, isLoading, isLoggingOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const t = useTranslations("governmentLayout");
  const tCommon = useTranslations("common");

  React.useEffect(() => {
    let rafId: number;
    if (!isLoading && !isLoggingOut && pathname !== "/government/login") {
      if (!user || user.role !== "GOVERNMENT") {
        rafId = requestAnimationFrame(() => router.replace("/government/login"));
      }
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [user, isLoading, isLoggingOut, pathname, router]);

  const navSections: DashboardNavSection[] = React.useMemo(
    () => [
      {
        section: t("section"),
        items: [
          {
            label: t("nav.dashboard"),
            href: "/government",
            icon: LayoutDashboard,
            active: pathname === "/government",
          },
          {
            label: t("nav.categories"),
            href: "/government/categories",
            icon: PieChart,
            active: pathname.startsWith("/government/categories"),
          },
          {
            label: t("nav.hotspots"),
            href: "/government/hotspots",
            icon: Map,
            active: pathname.startsWith("/government/hotspots"),
          },
          {
            label: t("nav.reports"),
            href: "/government/reports",
            icon: FileText,
            active: pathname.startsWith("/government/reports"),
          },
        ],
      },
      {
        section: t("sectionField"),
        items: [
          {
            label: t("nav.collectors"),
            href: "/government/collectors",
            icon: Truck,
            active: pathname.startsWith("/government/collectors"),
          },
          {
            label: t("nav.handovers"),
            href: "/government/handovers",
            icon: Archive,
            active: pathname.startsWith("/government/handovers"),
          },
          {
            label: t("nav.programs"),
            href: "/government/programs",
            icon: ClipboardCheck,
            active: pathname.startsWith("/government/programs"),
          },
          {
            label: t("nav.facilities"),
            href: "/government/facilities",
            icon: Warehouse,
            active: pathname.startsWith("/government/facilities"),
          },
          {
            label: t("nav.partners"),
            href: "/government/partners",
            icon: Handshake,
            active: pathname.startsWith("/government/partners"),
          },
        ],
      },
    ],
    [pathname, t],
  );

  if (isLoading) return null;

  if (pathname === "/government/login") {
    return <>{children}</>;
  }

  if (!user || user.role !== "GOVERNMENT") {
    return null;
  }

  return (
    <>
      {user.mustChangePassword && <ForcePasswordChangeOverlay />}
      <DashboardLayout
        bgClassName="bg-[#F8FAF9]"
        tabletSidebarMode="expanded"
        sidebar={
          <DashboardNav
            accent="government"
            tabletSidebarMode="expanded"
            roleLabel={
              user.cityCorporation === "DNCC"
                ? t("roleDncc")
                : user.cityCorporation === "DSCC"
                  ? t("roleDscc")
                  : t("roleDefault")
            }
            sections={navSections}
            logoutLabel={t("logOut")}
            moreLabel={t("more")}
            profileLabel={t("profileLabel")}
          />
        }
        header={
          <NavBar
            edgeToEdge
            hideBrandFrom="md"
            brand={
              <Link href="/government" className="flex items-center gap-2 font-brand text-xl font-bold text-[#152822] shrink-0">
                <Image
                  src="/images/circuvo.png"
                  alt={L("সার্কুভো লোগো", "Circuvo logo")}
                  width={200}
                  height={40}
                  className="h-6 w-auto rounded-sm shrink-0"
                />
                <span className="whitespace-nowrap">{tCommon("circuvo")}</span>
              </Link>
            }
            accent="government"
            actions={<NavAuthActions />}
          />
        }
      >
        <div className="mx-auto w-full max-w-[1440px] px-4 md:px-6 py-6">
          {children}
        </div>
      </DashboardLayout>
    </>
  );
}
