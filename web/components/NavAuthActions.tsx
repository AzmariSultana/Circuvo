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
    <div className="flex items-center gap-1.5 sm:gap-3">
      <LanguageSwitcher />
      {dashboardHref ? (
        <Button
          size="sm"
          href={dashboardHref}
          className="h-10 min-h-0 px-3.5 sm:px-5 text-[13px] sm:text-[14px] bg-[#147D64] hover:bg-[#0F6550] text-white rounded-full transition-all duration-300 shadow-sm font-semibold border-none whitespace-nowrap"
        >
          {t("dashboard")}
        </Button>
      ) : (
        <>
          <Button
            variant="ghost"
            size="sm"
            href="/login"
            className="hidden sm:inline-flex h-10 min-h-0 px-3 text-[14px] font-semibold text-[#152822] hover:text-[#147D64] transition-colors whitespace-nowrap"
          >
            {t("login")}
          </Button>
          <Button
            size="sm"
            href="/signup"
            className="hidden sm:inline-flex h-10 min-h-0 px-4 sm:px-5 text-[13px] sm:text-[14px] bg-[#147D64] hover:bg-[#0F6550] text-white rounded-full transition-all duration-300 shadow-sm font-semibold border-none whitespace-nowrap"
          >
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

export function MobileNavAuthFooter() {
  const t = useTranslations("topNav");
  const pathname = usePathname() ?? "/";
  const dashboardHref = usePublicDashboardHref(pathname);
  const activePortal = portalFromPath(pathname);

  if (activePortal || dashboardHref) {
    return null;
  }

  return (
    <div className="grid grid-cols-2 gap-2.5 border-t border-[#DFECE5] px-4 py-3 sm:hidden">
      <a
        href="/login"
        className="flex h-10 items-center justify-center rounded-full border border-[#CBEAD9] bg-[#F7FCF9] text-[14px] font-semibold text-[#152822]"
      >
        {t("login")}
      </a>
      <a
        href="/signup"
        className="flex h-10 items-center justify-center rounded-full bg-[#147D64] text-[14px] font-semibold text-white"
      >
        {t("getStarted")}
      </a>
    </div>
  );
}
