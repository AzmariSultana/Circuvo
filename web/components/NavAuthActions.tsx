"use client";

import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/AuthContext";
import type { Role } from "@/lib/api/auth";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useTranslations } from "next-intl";

const DASHBOARD_HOME_BY_ROLE: Partial<Record<Role, string>> = {
  COLLECTOR: "/collector",
  ADMIN: "/admin",
  GOVERNMENT: "/government",
};

export function NavAuthActions() {
  const t = useTranslations("topNav");
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const guestActions = (
    <div className="flex items-center gap-1.5 sm:gap-4">
      <LanguageSwitcher />
      <Button variant="ghost" size="sm" href="/login" className="px-2 h-8 text-sm sm:px-3 sm:h-10 sm:text-[16px] font-medium text-neutral-600 hover:text-[#114E29] transition-colors">
        {t("login")}
      </Button>
      <Button size="sm" href="/signup" className="px-3 h-8 text-sm sm:px-5 sm:h-10 sm:text-[16px] bg-[#114E29] hover:bg-green-800 text-white rounded-full transition-all duration-300 shadow-sm hover:shadow font-medium border-none">
        {t("getStarted")}
      </Button>
    </div>
  );
  if (isLoading) {
    const isDashboardRoute = pathname?.startsWith("/dashboard") || pathname?.startsWith("/collector") || pathname?.startsWith("/admin") || pathname?.startsWith("/government");

    if (isDashboardRoute) {
      return (
        <div className="flex items-center gap-1 sm:gap-3 opacity-50 pointer-events-none">
          <NotificationsPanel />
        </div>
      );
    }

    return guestActions;
  }

  if (user) {
    const dashboardHomeHref = DASHBOARD_HOME_BY_ROLE[user.role] ?? "/dashboard";

    const isInDashboardShell = pathname?.startsWith(dashboardHomeHref) || pathname?.startsWith("/profile") || pathname?.startsWith("/waste-recognition") || false;

    // On public pages, a signed-in visitor gets a way back to their dashboard
    // (the landing page no longer auto-redirects — several portals can be signed in).
    if (!isInDashboardShell) {
      return (
        <div className="flex items-center gap-1.5 sm:gap-4">
          <LanguageSwitcher />
          <Button size="sm" href={dashboardHomeHref} className="px-3 h-8 text-sm sm:px-5 sm:h-10 sm:text-[16px] bg-[#114E29] hover:bg-green-800 text-white rounded-full transition-all duration-300 shadow-sm hover:shadow font-medium border-none">
            {t("dashboard")}
          </Button>
        </div>
      );
    }

    // Inside the dashboard shell — show the full user controls
    return (
      <div className="flex items-center gap-1 sm:gap-3">
        <NotificationsPanel />
      </div>
    );
  }


  return guestActions;
}
