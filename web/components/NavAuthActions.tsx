"use client";

import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/AuthContext";
import type { Role } from "@/lib/api/auth";
import { NotificationsPanel } from "@/components/NotificationsPanel";

const DASHBOARD_HOME_BY_ROLE: Partial<Record<Role, string>> = {
  COLLECTOR: "/collector",
  ADMIN: "/admin",
  RECYCLING_COMPANY: "/recycling/dashboard",
};

export function NavAuthActions() {
  const { user, isLoading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();




  if (isLoading) {
    const isDashboardRoute = pathname?.startsWith("/dashboard") || pathname?.startsWith("/collector") || pathname?.startsWith("/admin") || pathname?.startsWith("/recycling") || pathname?.startsWith("/business");

    if (isDashboardRoute) {
      return (
        <div className="flex items-center gap-1 sm:gap-3 opacity-50 pointer-events-none">
          <Button variant="ghost" size="sm" className="px-2 sm:px-3 md:hidden">
            <Icon icon={LogOut} size="sm" className="sm:hidden" />
          </Button>
          <NotificationsPanel />
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 sm:gap-4">
        <Button variant="ghost" size="sm" href="/login" className="px-3 h-10 text-[16px] font-medium text-neutral-600 hover:text-[#114E29] transition-colors">
          Log in
        </Button>
        <Button size="sm" href="/signup" className="px-5 h-10 text-[16px] bg-[#114E29] hover:bg-green-800 text-white rounded-full transition-all duration-300 shadow-sm hover:shadow font-medium border-none">
          Get Started
        </Button>
      </div>
    );
  }

  if (user) {
    let dashboardHomeHref = DASHBOARD_HOME_BY_ROLE[user.role] ?? "/dashboard";
    if (user.role === "USER" && (user as any).accountType === "BUSINESS") {
      dashboardHomeHref = "/business/dashboard";
    }

    const isRecyclingShell = user.role === "RECYCLING_COMPANY" && pathname?.startsWith("/recycling");
    const isInDashboardShell = isRecyclingShell || pathname?.startsWith(dashboardHomeHref) || pathname?.startsWith("/profile") || pathname?.startsWith("/waste-recognition") || false;

    // On public pages (not inside the dashboard), show plain guest-style buttons
    if (!isInDashboardShell) {
      return (
        <div className="flex items-center gap-2 sm:gap-4">
          <Button variant="ghost" size="sm" href="/login" className="px-3 h-10 text-[16px] font-medium text-neutral-600 hover:text-[#114E29] transition-colors">
            Log in
          </Button>
          <Button size="sm" href="/signup" className="px-5 h-10 text-[16px] bg-[#114E29] hover:bg-green-800 text-white rounded-full transition-all duration-300 shadow-sm hover:shadow font-medium border-none">
            Get Started
          </Button>
        </div>
      );
    }

    // Inside the dashboard shell — show the full user controls
    return (
      <div className="flex items-center gap-1 sm:gap-3">
        <Button
          variant="ghost"
          size="sm"
          className="px-2 sm:px-3 text-neutral-500 hover:text-error-600 md:hidden"
          title="Log out"
          onClick={() => {
            void logout()
              .catch(() => undefined)
              .finally(() => {
                router.push("/");
              });
          }}
        >
          <Icon icon={LogOut} size="sm" />
        </Button>
        <NotificationsPanel />
      </div>
    );
  }


  return (
    <div className="flex items-center gap-2 sm:gap-4">
      <Button variant="ghost" size="sm" href="/login" className="px-3 h-10 text-[16px] font-medium text-neutral-600 hover:text-[#114E29] transition-colors">
        Log in
      </Button>
      <Button size="sm" href="/signup" className="px-5 h-10 text-[16px] bg-[#114E29] hover:bg-green-800 text-white rounded-full transition-all duration-300 shadow-sm hover:shadow font-medium border-none">
        Get Started
      </Button>
    </div>
  );
}
