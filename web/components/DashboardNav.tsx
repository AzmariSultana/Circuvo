"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { LogOut, MoreHorizontal, X, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth/AuthContext";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { resolveAvatarUrl } from "@/lib/api/users";
import type { RoleAccent } from "@/components/NavBar";
import { cn } from "@/lib/utils";

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  active?: boolean;
}

export interface DashboardNavSection {
  section?: string;
  items: DashboardNavItem[];
}

export interface DashboardNavProps {
  sections: DashboardNavSection[];
  accent: RoleAccent;
  roleLabel: string;
  className?: string;
  /** Set to false when the portal already has a logout button elsewhere (e.g. top NavBar). Defaults to true. */
  showLogoutInDrawer?: boolean;
  /** Phone bar with only the given tabs (no "More" sheet) and larger labels (for the household portal). */
  simpleMobile?: boolean;
  /** Tablet (768-1023px) presentation: labeled sidebar ("expanded"), icon rail ("rail"), or bottom tab bar ("bottomBar"). */
  tabletSidebarMode?: "rail" | "expanded" | "bottomBar";
  logoutLabel?: string;
  moreLabel?: string;
  profileLabel?: string;
  profileHref?: string;
}

const sidebarFillClasses: Record<RoleAccent, string> = {
  user: "bg-role-user-900 border-r border-white/10 shadow-2xl",
  collector: "bg-role-collector-900 border-r border-white/10 shadow-2xl",
  admin: "bg-[#3C096C] border-r border-white/10",
  government: "bg-[#0F172A] border-r border-[#1E293B] shadow-2xl",
};

const activePillFillClasses: Record<RoleAccent, string> = {
  user: "bg-white/[0.14] shadow-sm ring-1 ring-white/15 relative overflow-hidden before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-r-full before:bg-primary-400",
  collector: "bg-[#243B5A] shadow-sm relative overflow-hidden before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-[#3B82F6]",
  admin: "bg-[#7B2CBF] ring-1 ring-white/20",
  government: "bg-[#166534] shadow-sm",
};

const ringOffsetClasses: Record<RoleAccent, string> = {
  user: "focus-visible:ring-offset-role-user-900",
  collector: "focus-visible:ring-offset-role-collector-900",
  admin: "focus-visible:ring-offset-[#3C096C]",
  government: "focus-visible:ring-offset-[#0F172A]",
};

const darkSurfaceFocusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-0 focus-visible:ring-offset-2";

const lightSurfaceFocusRing = "focus-visible:outline-none focus-visible:shadow-focus";

function resolveActiveStates(items: DashboardNavItem[], pathname: string | null): boolean[] {
  const result = items.map((item) => item.active);
  const hasExplicitActive = result.some((isActive) => isActive === true);

  if (!hasExplicitActive && pathname) {
    const candidates = items
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.active === undefined);

    if (candidates.length > 0) {
      const exact = candidates.find(({ item }) => item.href === pathname);
      if (exact) {
        result[exact.index] = true;
      } else {
        let best: { index: number; length: number } | null = null;
        for (const { item, index } of candidates) {
          if (item.href === "/") continue;
          const matches = pathname === item.href || pathname.startsWith(`${item.href}/`);
          if (matches && (!best || item.href.length > best.length)) {
            best = { index, length: item.href.length };
          }
        }
        if (best) result[best.index] = true;
      }
    }
  }

  return result.map((value) => value ?? false);
}

export function DashboardNav({
  sections,
  accent,
  roleLabel,
  className,
  showLogoutInDrawer = true,
  simpleMobile = false,
  tabletSidebarMode = "rail",
  logoutLabel = "Log out",
  moreLabel = "More",
  profileLabel = "View Profile",
  profileHref,
}: DashboardNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const tCommon = useTranslations("common");
  const allItems = React.useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const activeStates = React.useMemo(() => resolveActiveStates(allItems, pathname), [allItems, pathname]);
  const [openForPathname, setOpenForPathname] = React.useState<string | null>(null);
  const [logoutErrorState, setLogoutErrorState] = React.useState<{
    pathname: string;
    message: string;
  } | null>(null);
  const isMoreOpen = openForPathname === pathname;
  const logoutError = logoutErrorState?.pathname === pathname ? logoutErrorState.message : null;

  React.useEffect(() => {
    if (!isMoreOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenForPathname(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMoreOpen]);

  const resolvedProfileHref =
    profileHref ??
    (accent === "collector"
      ? "/collector/profile"
      : accent === "admin"
        ? "/admin/settings"
        : accent === "government"
          ? "/government/settings"
          : "/profile");

  const handleLogout = () => {
    setOpenForPathname(null);
    setLogoutErrorState(null);
    void logout()
      .then(() => {
        router.replace("/");
      })
      .catch(() => {
        setLogoutErrorState({ pathname: pathname ?? "", message: tCommon("logoutFailed") });
      });
  };

  // Mobile tab bar: show first 4 items as primary tabs + a "More" button.
  // Any remaining items stay reachable inside the slide-up drawer.
  const PRIMARY_MOBILE_COUNT = 4;
  const primaryMobileItems = allItems.slice(0, PRIMARY_MOBILE_COUNT);
  const drawerSections = sections
    .map((s) => ({
      ...s,
      items: s.items.filter((item) => !primaryMobileItems.some((p) => p.href === item.href)),
    }))
    .filter((s) => s.items.length > 0);

  return (
    <>
      {logoutError && (
        <div
          role="alert"
          className="fixed inset-x-4 top-20 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-error-500 bg-error-50 px-4 py-3 text-[15px] font-medium text-error-700 shadow-lg"
        >
          <span>{logoutError}</span>
          <button
            type="button"
            onClick={() => setLogoutErrorState(null)}
            aria-label={tCommon("close")}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-error-700 hover:bg-error-100"
          >
            <Icon icon={X} size="sm" aria-hidden />
          </button>
        </div>
      )}

      {/* Desktop (and tablet when tabletSidebarMode="expanded") fixed labeled sidebar */}
      <nav
        aria-label={tCommon("navPrimary")}
        className={cn(
          "fixed top-0 bottom-0 left-0 z-50 hidden shrink-0 flex-col overflow-y-auto overflow-x-hidden overscroll-contain",
          tabletSidebarMode === "expanded" ? "md:flex md:w-[208px] lg:w-sidebar" : "lg:flex w-sidebar",
          sidebarFillClasses[accent],
          className,
        )}
      >
        <div
          className={cn(
            "flex shrink-0 items-center justify-between h-[88px] border-b",
            tabletSidebarMode === "expanded" ? "px-4 lg:px-6" : "px-6",
            accent === "admin"
              ? "border-white/10"
              : accent === "government"
                ? "border-[#1E293B]"
                : "border-white/10",
          )}
        >
          <div className="flex flex-col justify-center min-w-0">
            <Link href="/" className="font-brand text-3xl font-bold tracking-wide text-white leading-none">
              {tCommon("circuvo")}
            </Link>
            <span
              className={cn(
                "text-[14px] uppercase tracking-wider mt-1 font-semibold truncate",
                accent === "government" ? "text-[#10B981]" : "text-white/80",
              )}
            >
              {roleLabel}
            </span>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto overflow-x-hidden pt-6">
          {sections.map((section, sIdx) => (
            <div key={sIdx} className="mb-6 last:mb-0">
              {section.section && (
                <h3
                  className={cn(
                    "px-6 mb-3 uppercase opacity-100",
                    accent === "admin"
                      ? "!text-white/80 tracking-wider text-[14px] font-semibold"
                      : accent === "government"
                        ? "text-[#94A3B8] tracking-wider font-semibold text-[14px]"
                        : "text-[14px] text-white/70 tracking-wider font-semibold",
                  )}
                >
                  {section.section}
                </h3>
              )}
              <ul className={cn("flex flex-col gap-1", tabletSidebarMode === "expanded" ? "px-3 lg:px-4" : "px-4")}>
                {section.items.map((item) => {
                  const globalIndex =
                    sections.slice(0, sIdx).reduce((acc, s) => acc + s.items.length, 0) +
                    section.items.indexOf(item);
                  const isActive = activeStates[globalIndex];
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={(e) => {
                          if (isActive && pathname === item.href) {
                            e.preventDefault();
                            window.location.reload();
                          }
                        }}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "group flex min-h-[48px] items-center rounded-xl py-3 text-body-sm font-medium transition-colors",
                          tabletSidebarMode === "expanded" ? "gap-3 lg:gap-4 px-3 lg:px-4" : "gap-4 px-4",
                          darkSurfaceFocusRing,
                          ringOffsetClasses[accent],
                          isActive
                            ? cn(
                                activePillFillClasses[accent],
                                accent === "admin" || accent === "government" ? "text-[#FFFFFF]" : "text-neutral-0 font-semibold",
                              )
                            : accent === "user"
                              ? "text-white/80 hover:text-white hover:bg-white/[0.08]"
                              : accent === "admin"
                                ? "text-[#FFFFFF] hover:text-[#FFFFFF] hover:bg-[#5A189A]"
                                : accent === "government"
                                  ? "text-[#94A3B8] hover:bg-[#1E293B] hover:text-white"
                                  : "text-neutral-0/80 hover:text-neutral-0 hover:bg-white/5",
                        )}
                      >
                        <div
                          className={cn(
                            "flex items-center justify-center h-8 w-8 shrink-0 transition-colors rounded-lg",
                            isActive
                              ? accent === "user"
                                ? "bg-primary-500/25 text-primary-300"
                                : accent === "collector"
                                  ? "text-[#60A5FA]"
                                  : accent === "admin" || accent === "government"
                                    ? "text-[#FFFFFF]"
                                    : "bg-white/20 rounded-full"
                              : accent === "user"
                                ? "text-white/60 group-hover:text-white"
                                : accent === "collector"
                                  ? "text-white/50 group-hover:text-white/90"
                                  : accent === "admin"
                                    ? "text-[#EDE9FE] group-hover:text-[#FFFFFF]"
                                    : accent === "government"
                                      ? "text-[#64748B] group-hover:text-white"
                                      : "bg-white/5 group-hover:bg-white/10 rounded-full",
                          )}
                        >
                          <Icon icon={item.icon} size="sm" />
                        </div>
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-auto px-3 lg:px-4 pb-4 border-t border-white/10 pt-2">
          <div
            className={cn(
              "flex items-center justify-between p-2 lg:p-3 rounded-xl transition-colors group mt-2 border border-transparent",
              accent === "admin"
                ? "hover:bg-[#4C1D95] hover:border-white/10"
                : accent === "government"
                  ? "hover:bg-[#1E293B]"
                  : "hover:bg-white/5 hover:border-white/5",
            )}
          >
            <Link href={resolvedProfileHref} className="flex items-center gap-3 overflow-hidden flex-1 min-h-[48px]">
              <Avatar
                name={user?.fullName || tCommon("userFallback")}
                src={resolveAvatarUrl(user?.avatarUrl ?? null)}
                size="sm"
                accent={accent}
                className="shrink-0 ring-1 ring-white/20 group-hover:ring-white/40 transition-all"
              />
              <div className="flex flex-col overflow-hidden">
                <span className="truncate text-body-sm font-semibold text-white group-hover:text-white/90">
                  {user?.fullName || tCommon("userFallback")}
                </span>
                {(user?.email || user?.phone) && (
                  <span className="text-[14px] text-white/75 truncate tracking-wide">
                    {user.email || user.phone}
                  </span>
                )}
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="ml-1 shrink-0 text-white/60 transition-colors hover:text-white h-12 w-12 flex items-center justify-center rounded-lg hover:bg-white/10"
              title={logoutLabel}
              aria-label={logoutLabel}
            >
              <Icon icon={LogOut} size="sm" />
            </button>
          </div>
        </div>
      </nav>

      {/* Tablet icon-only collapsed rail (only for portals with tabletSidebarMode="rail") */}
      {tabletSidebarMode === "rail" && (
        <nav
          aria-label={tCommon("navPrimaryCompact")}
          className={cn(
            "fixed top-0 bottom-0 left-0 z-50 hidden w-rail shrink-0 flex-col items-center overflow-y-auto overflow-x-hidden overscroll-contain lg:hidden md:flex",
            sidebarFillClasses[accent],
          )}
        >
          <div
            className={cn(
              "flex h-16 w-full shrink-0 items-center justify-center border-b",
              accent === "admin"
                ? "border-white/10"
                : accent === "government"
                  ? "border-[#1E293B]"
                  : "border-white/10",
            )}
          >
            <Link href="/" className="font-brand text-3xl font-bold text-white" aria-label={tCommon("navHome")}>
              C
            </Link>
          </div>
          <ul className="flex flex-col items-center gap-1 pt-6">
            {allItems.map((item, index) => {
              const isActive = activeStates[index];
              return (
                <li key={item.href} className="group relative">
                  <Link
                    href={item.href}
                    title={item.label}
                    aria-label={item.label}
                    onClick={(e) => {
                      if (isActive && pathname === item.href) {
                        e.preventDefault();
                        window.location.reload();
                      }
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-xl transition-all duration-200 mt-1 mb-1",
                      darkSurfaceFocusRing,
                      ringOffsetClasses[accent],
                      isActive
                        ? cn(
                            activePillFillClasses[accent],
                            accent === "user"
                              ? "text-primary-300"
                              : accent === "collector"
                                ? "text-[#60A5FA]"
                                : accent === "admin" || accent === "government"
                                  ? "text-[#FFFFFF]"
                                  : "text-neutral-0",
                          )
                        : accent === "user"
                          ? "text-white/75 hover:text-white hover:bg-white/[0.08]"
                          : accent === "admin"
                            ? "text-[#D8D4FE] hover:text-[#FFFFFF] hover:bg-[#4C1D95]"
                            : accent === "government"
                              ? "text-[#94A3B8] hover:bg-[#1E293B] hover:text-white"
                              : "text-neutral-0/80 hover:text-neutral-0 hover:bg-white/5",
                    )}
                  >
                    <Icon
                      icon={item.icon}
                      size="md"
                      className={cn(
                        (accent === "admin" || accent === "government") && !isActive && "text-[#EDE9FE] group-hover:text-[#FFFFFF]",
                        (accent === "admin" || accent === "government") && isActive && "text-[#FFFFFF]",
                      )}
                    />
                  </Link>
                  <span
                    role="tooltip"
                    aria-hidden="true"
                    className="pointer-events-none absolute left-full top-1/2 z-10 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-neutral-800 px-3 py-1 text-[14px] text-neutral-0 opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                  >
                    {item.label}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-auto pb-4 flex flex-col items-center gap-2">
            <Link
              href={resolvedProfileHref}
              className={cn(
                "group relative flex h-12 w-12 items-center justify-center rounded-full transition-colors border border-transparent",
                accent === "admin"
                  ? "hover:bg-[#4C1D95] hover:border-white/10"
                  : accent === "government"
                    ? "hover:bg-[#1E293B]"
                    : "hover:bg-white/10 hover:border-white/5",
              )}
              title={profileLabel}
              aria-label={profileLabel}
            >
              <Avatar
                name={user?.fullName || tCommon("userFallback")}
                src={resolveAvatarUrl(user?.avatarUrl ?? null)}
                size="sm"
                accent={accent}
                className="ring-1 ring-white/20 group-hover:ring-white/40 transition-all"
              />
              <span
                role="tooltip"
                aria-hidden="true"
                className="pointer-events-none absolute left-full top-1/2 z-10 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-neutral-800 px-3 py-1 text-[14px] text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
              >
                {user?.fullName || profileLabel}
              </span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className={cn(
                "group relative flex h-12 w-12 items-center justify-center rounded-full text-white/80 transition-colors border border-transparent",
                accent === "admin"
                  ? "hover:bg-[#4C1D95] hover:border-white/10 hover:text-[#FFFFFF]"
                  : accent === "government"
                    ? "hover:bg-[#1E293B] hover:text-white"
                    : "hover:bg-white/10 hover:text-white hover:border-white/5",
              )}
              title={logoutLabel}
              aria-label={logoutLabel}
            >
              <Icon icon={LogOut} size="md" />
              <span
                role="tooltip"
                aria-hidden="true"
                className="pointer-events-none absolute left-full top-1/2 z-10 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-neutral-800 px-3 py-1 text-[14px] text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
              >
                {logoutLabel}
              </span>
            </button>
          </div>
        </nav>
      )}

      {/* Backdrop (mobile More sheet) */}
      {isMoreOpen && (
        <div
          className={cn(
            "fixed inset-0 z-40 bg-black/60 backdrop-blur-sm",
            tabletSidebarMode === "bottomBar" ? "lg:hidden" : "md:hidden",
          )}
          onClick={() => setOpenForPathname(null)}
          aria-hidden="true"
        />
      )}

      {/* Slide-up drawer */}
      <div
        role="dialog"
        aria-label={tCommon("navMore")}
        aria-modal={isMoreOpen ? true : undefined}
        aria-hidden={isMoreOpen ? undefined : true}
        inert={!isMoreOpen}
        className={cn(
          "fixed inset-x-0 bottom-20 z-50 rounded-t-3xl shadow-2xl border-t border-white/10 transition-transform duration-300 ease-out overflow-y-auto",
          tabletSidebarMode === "bottomBar" ? "lg:hidden" : "md:hidden",
          sidebarFillClasses[accent],
          isMoreOpen ? "translate-y-0" : "translate-y-[calc(100%+5rem)]",
        )}
        style={{ maxHeight: "calc(85dvh - 5rem)" }}
      >
        <div className="flex justify-center pt-3 pb-2">
          <div className="w-10 h-1 rounded-full bg-white/30" />
        </div>

        <div
          className={cn(
            "px-4 pt-2 pb-4 border-b",
            accent === "admin"
              ? "border-white/10"
              : accent === "government"
                ? "border-[#1E293B]"
                : "border-white/10",
          )}
        >
          <Link
            href={resolvedProfileHref}
            onClick={() => setOpenForPathname(null)}
            className={cn(
              "flex min-h-[48px] items-center gap-3 p-3 rounded-2xl transition-colors",
              accent === "admin"
                ? "hover:bg-[#4C1D95] active:bg-[#4C1D95]"
                : accent === "government"
                  ? "hover:bg-[#1E293B] active:bg-[#1E293B]"
                  : "hover:bg-white/5 active:bg-white/10",
            )}
          >
            <Avatar
              name={user?.fullName || tCommon("userFallback")}
              src={resolveAvatarUrl(user?.avatarUrl ?? null)}
              size="md"
              accent={accent}
              className="shrink-0 ring-2 ring-white/20"
            />
            <div className="flex flex-col overflow-hidden">
              <span className="truncate text-[14px] font-semibold text-white">{user?.fullName || tCommon("userFallback")}</span>
              <span className="text-[14px] text-white/75 tracking-wide truncate">
                {[user?.email || user?.phone, profileLabel].filter(Boolean).join(" · ")}
              </span>
            </div>
            <ChevronRight className="ml-auto h-4 w-4 text-white/60 shrink-0" />
          </Link>
        </div>

        <div className="px-4 py-4 space-y-5">
          {drawerSections.map((section, sIdx) => (
            <div key={sIdx}>
              {section.section && (
                <h3
                  className={cn(
                    "px-3 mb-3 uppercase opacity-100",
                    accent === "admin"
                      ? "!text-white/80 tracking-wider text-[14px] font-semibold"
                      : "text-[14px] text-white/70 tracking-wider font-semibold",
                  )}
                >
                  {section.section}
                </h3>
              )}
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const globalIndex = allItems.findIndex((a) => a.href === item.href);
                  const isActive = activeStates[globalIndex] ?? false;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setOpenForPathname(null)}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "flex min-h-[48px] items-center gap-4 px-3 py-3 rounded-xl text-sm font-medium transition-colors",
                          darkSurfaceFocusRing,
                          ringOffsetClasses[accent],
                          isActive
                            ? cn(
                                activePillFillClasses[accent],
                                accent === "admin" || accent === "government" ? "text-[#FFFFFF]" : "text-white",
                              )
                            : accent === "admin"
                              ? "text-[#FFFFFF] hover:text-[#FFFFFF] hover:bg-[#5A189A] active:bg-[#5A189A]"
                              : accent === "government"
                                ? "text-[#94A3B8] hover:text-white hover:bg-[#1E293B] active:bg-[#1E293B]"
                                : "text-white/70 hover:text-white hover:bg-white/5 active:bg-white/10",
                        )}
                      >
                        <div
                          className={cn(
                            "flex items-center justify-center h-8 w-8 shrink-0",
                            isActive
                              ? accent === "admin" || accent === "government"
                                ? "text-[#FFFFFF]"
                                : "text-white"
                              : accent === "admin" || accent === "government"
                                ? "text-[#EDE9FE] group-hover:text-[#FFFFFF]"
                                : "text-white/40",
                          )}
                        >
                          <Icon icon={item.icon} size="sm" />
                        </div>
                        <span>{item.label}</span>
                        {isActive && <div className="ml-auto w-2 h-2 rounded-full bg-current opacity-70" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {showLogoutInDrawer && (
          <div
            className={cn(
              "px-4 pb-3 pt-2 border-t flex flex-col gap-2",
              accent === "admin"
                ? "border-white/10"
                : accent === "government"
                  ? "border-[#1E293B]"
                  : "border-white/10",
            )}
          >
            <button
              type="button"
              onClick={handleLogout}
              className={cn(
                "flex min-h-[48px] w-full items-center gap-4 px-3 py-3 rounded-xl transition-colors text-sm font-medium",
                accent === "admin"
                  ? "text-[#FFFFFF] hover:text-[#FFFFFF] hover:bg-[#5A189A] active:bg-[#5A189A]"
                  : accent === "government"
                    ? "text-[#94A3B8] hover:text-white hover:bg-[#1E293B] active:bg-[#1E293B]"
                    : "text-white/60 hover:text-white hover:bg-white/5 active:bg-white/10",
              )}
            >
              <div className="flex items-center justify-center h-8 w-8 shrink-0 text-white/60">
                <Icon icon={LogOut} size="sm" />
              </div>
              <span>{logoutLabel}</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom tab bar (mobile, and tablet when tabletSidebarMode="bottomBar") */}
      <div
        className={cn(
          "fixed bottom-4 z-50",
          tabletSidebarMode === "bottomBar"
            ? "inset-x-2 sm:inset-x-4 md:inset-x-0 md:mx-auto md:max-w-[640px] md:px-4 lg:hidden"
            : "inset-x-4 md:hidden",
        )}
      >
        <nav
          aria-label={tCommon("navPrimaryMobile")}
          className={cn(
            "flex h-16 items-stretch rounded-2xl overflow-hidden",
            accent === "admin"
              ? "bg-[#3C096C] border border-white/20 shadow-md"
              : accent === "user"
                ? "bg-role-user-900 border border-role-user-700 shadow-lg"
                : accent === "collector"
                  ? "bg-role-collector-900 border border-role-collector-700 shadow-lg"
                  : accent === "government"
                    ? "bg-[#0F172A] border border-[#334155] shadow-lg"
                    : "bg-neutral-900 border border-neutral-800 shadow-lg",
          )}
        >
          <ul className="flex w-full items-stretch">
            {primaryMobileItems.map((item, index) => {
              const isActive = activeStates[index];
              return (
                <li key={item.href} className="flex-1 overflow-hidden">
                  <Link
                    href={item.href}
                    onClick={(e) => {
                      if (isActive && pathname === item.href) {
                        e.preventDefault();
                        window.location.reload();
                      }
                    }}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex h-full w-full flex-col items-center justify-center gap-1 text-[14px] transition-colors overflow-hidden px-1",
                      lightSurfaceFocusRing,
                      isActive
                        ? accent === "user"
                          ? "text-white bg-white/[0.14] border-t-2 border-primary-400 font-semibold"
                          : accent === "collector"
                            ? "text-white bg-[#243B5A] border-t-2 border-[#3B82F6]"
                            : accent === "government"
                              ? "text-white bg-[#166534] border-t-2 border-[#22C55E]"
                              : accent === "admin"
                                ? "text-white bg-[#7B2CBF] border-t-2 border-white"
                                : "text-white bg-white/10"
                        : accent === "user"
                          ? "text-white/80 hover:text-white hover:bg-white/[0.08]"
                          : accent === "government"
                            ? "text-[#94A3B8] hover:text-white hover:bg-[#1E293B]"
                            : "text-white/80 hover:text-white hover:bg-white/10",
                    )}
                  >
                    <div
                      className={cn(
                        "flex items-center justify-center h-8 w-8 shrink-0 transition-colors",
                        isActive
                          ? accent === "user"
                            ? "text-primary-300"
                            : accent === "collector"
                              ? "text-[#60A5FA]"
                              : accent === "government"
                                ? "text-[#22C55E]"
                                : "text-white"
                          : "bg-transparent",
                      )}
                    >
                      <Icon icon={item.icon} size="sm" className="shrink-0" />
                    </div>
                    <span
                      className={cn(
                        "w-full truncate text-center leading-tight",
                        simpleMobile ? "text-[14px] font-semibold" : "text-[14px] font-medium",
                      )}
                    >
                      {item.label}
                    </span>
                  </Link>
                </li>
              );
            })}

            {!simpleMobile && (
              <li className="flex-1 overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setOpenForPathname((prev) => (prev === pathname ? null : (pathname ?? "")))
                  }
                  aria-expanded={isMoreOpen}
                  aria-haspopup="dialog"
                  aria-label={moreLabel}
                  className={cn(
                    "flex h-full w-full flex-col items-center justify-center gap-1 text-[14px] transition-colors overflow-hidden px-1",
                    lightSurfaceFocusRing,
                    isMoreOpen
                      ? accent === "user"
                        ? "text-white bg-role-user-700/50 border-t-2 border-role-user-500"
                        : accent === "government"
                          ? "text-white bg-[#166534] border-t-2 border-[#22C55E]"
                          : accent === "admin"
                            ? "text-white bg-[#7B2CBF] border-t-2 border-white"
                            : "text-white bg-white/10 border-t-2 border-white/30"
                      : accent === "user"
                        ? "text-white/90 hover:text-white hover:bg-role-user-700/30"
                        : accent === "government"
                          ? "text-[#94A3B8] hover:text-white hover:bg-[#1E293B]"
                          : "text-white/80 hover:text-white hover:bg-white/10",
                  )}
                >
                  <div className="flex items-center justify-center h-8 w-8 shrink-0">
                    <Icon icon={isMoreOpen ? X : MoreHorizontal} size="sm" className="shrink-0" />
                  </div>
                  <span className="w-full truncate text-center text-[14px] font-medium leading-tight">{moreLabel}</span>
                </button>
              </li>
            )}
          </ul>
        </nav>
      </div>
    </>
  );
}
