"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { listSignedInAccounts } from "@/lib/api/auth";
import type { Portal } from "@/lib/portal";
import { Button } from "@/components/Button";
import { NotificationsPanel } from "@/components/NotificationsPanel";
import { SupportHelpButton } from "@/components/SupportHelpSheet";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useTranslations } from "next-intl";
import { portalFromPath } from "@/lib/portal";

export function NavAuthActions() {
  const t = useTranslations("topNav");
  const pathname = usePathname() ?? "/";

  const dashboardHref = usePublicDashboardHref(pathname);
  const activePortal = portalFromPath(pathname);

  if (activePortal) {
    return (
      <div className="flex items-center gap-2 sm:gap-3">
        <LanguageSwitcher />
        {activePortal === "collector" && <SupportHelpButton variant="collector" />}
        <NotificationsPanel />
      </div>
    );
  }

  // Public pages: a signed-in household (or collector) gets their dashboard; everyone else Log in / Get started.
  return (
    <div className="flex items-center gap-2 sm:gap-4">
      <LanguageSwitcher />
      {dashboardHref ? (
        <Button size="sm" href={dashboardHref} className="px-3 min-h-[48px] text-[14px] sm:px-5 sm:text-[16px] bg-[#114E29] hover:bg-green-800 text-white rounded-full transition-all duration-300 shadow-sm hover:shadow font-medium border-none">
          {t("dashboard")}
        </Button>
      ) : (
          <>
            <Button variant="ghost" size="sm" href="/login" className="px-2 min-h-[48px] text-[14px] sm:px-3 sm:text-[16px] font-medium text-neutral-600 hover:text-[#114E29] transition-colors">
              {t("login")}
            </Button>
            <Button size="sm" href="/signup" className="px-3 min-h-[48px] text-[14px] sm:px-5 sm:text-[16px] bg-[#114E29] hover:bg-green-800 text-white rounded-full transition-all duration-300 shadow-sm hover:shadow font-medium border-none">
              {t("getStarted")}
            </Button>
          </>
      )}
    </div>
  );
}

// The public site is for households and collectors only: staff portals
// (admin, government) are never surfaced here, even if signed in.
const PUBLIC_HOME: Partial<Record<Portal, string>> = { user: "/dashboard", collector: "/collector" };

function usePublicDashboardHref(pathname: string): string | null {
  const [href, setHref] = React.useState<string | null>(null);
  const isPublicPage = !portalFromPath(pathname);
  React.useEffect(() => {
    if (!isPublicPage) return;
    let cancelled = false;
    listSignedInAccounts()
      .then((accounts) => {
        const first = accounts.find((a) => PUBLIC_HOME[a.portal]);
        if (!cancelled) setHref(first ? PUBLIC_HOME[first.portal]! : null);
      })
      .catch(() => !cancelled && setHref(null));
    return () => {
      cancelled = true;
    };
  }, [isPublicPage, pathname]);
  return href;
}
