"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { LogOut, MoreHorizontal, X, ChevronRight } from "lucide-react";
import { useAuth } from "@/lib/auth/AuthContext";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/Avatar";
import { resolveAvatarUrl } from "@/lib/api/users";
import type { RoleAccent } from "@/components/NavBar";
import { cn } from "@/lib/utils";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";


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
  brand?: React.ReactNode;
  className?: string;
  /** Set to false when the portal already has a logout button elsewhere (e.g. top NavBar). Defaults to true. */
  showLogoutInDrawer?: boolean;
  /** Phone bar with only the given tabs (no "More" sheet) and larger labels — for the household portal. */
  simpleMobile?: boolean;
}

const sidebarFillClasses: Record<RoleAccent, string> = {
  user: "bg-role-user-900 border-r border-white/10 shadow-2xl",
  collector: "bg-role-collector-900/95 backdrop-blur-xl border-r border-white/5 shadow-2xl",
  admin: "bg-[#3C096C] backdrop-blur-xl border-r border-[rgba(255,255,255,0.08)] shadow-2xl",
  government: "bg-[#0F172A] border-r border-[#1E293B] shadow-2xl",
};

const activePillFillClasses: Record<RoleAccent, string> = {
  user: "bg-role-user-700/50 shadow-sm ring-1 ring-white/5",
  collector: "bg-[#243B5A] shadow-sm relative overflow-hidden before:absolute before:inset-y-0 before:left-0 before:w-1 before:bg-[#3B82F6]",
  admin: "bg-[#7B2CBF] shadow-md shadow-[#7B2CBF]/20 ring-1 ring-[#7B2CBF]/50",
  government: "bg-[#166534] shadow-sm",
};

const ringOffsetClasses: Record<RoleAccent, string> = {
  user: "focus-visible:ring-offset-role-user-900",
  collector: "focus-visible:ring-offset-role-collector-900",
  admin: "focus-visible:ring-offset-[#3C096C]",
  government: "focus-visible:ring-offset-[#0F172A]",
};

const mobileActiveTextClasses: Record<RoleAccent, string> = {
  user: "text-role-user-500",
  collector: "text-[#60A5FA]",
  admin: "text-[#FFFFFF]",
  government: "text-[#22C55E]",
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
  brand,
  className,
  showLogoutInDrawer = true,
  simpleMobile = false,
}: DashboardNavProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const shortName = user?.fullName.trim().split(/\s+/)[0] ?? user?.fullName;
  const allItems = React.useMemo(() => sections.flatMap(s => s.items), [sections]);
  const activeStates = React.useMemo(() => resolveActiveStates(allItems, pathname), [allItems, pathname]);
  const [isMoreOpen, setIsMoreOpen] = React.useState(false);

  // Close the drawer whenever the user navigates
  React.useEffect(() => {
    setIsMoreOpen(false);
  }, [pathname]);

  // Mobile tab bar: show first 4 items as primary tabs + a "More" button.
  // All remaining sections (profile, records, rewards, support, logout) live
  // in a slide-up drawer so mobile users can reach every page.
  const PRIMARY_MOBILE_COUNT = 4;
  const primaryMobileItems = allItems.slice(0, PRIMARY_MOBILE_COUNT);
  const drawerSections = sections
    .map((s) => ({
      ...s,
      items: s.items.filter(
        (item) => !primaryMobileItems.some((p) => p.href === item.href)
      ),
    }))
    .filter((s) => s.items.length > 0);

  return (
    <>
      {/* Desktop — fixed full sidebar (lg+, §6.4) */}
      <nav
        aria-label="Primary"
        className={cn(
          "fixed top-0 bottom-0 left-0 z-50 hidden w-sidebar shrink-0 flex-col overflow-y-auto overflow-x-hidden overscroll-contain lg:flex",
          sidebarFillClasses[accent],
          className
        )}
      >
        <div className={cn("flex shrink-0 items-center justify-between px-6 h-[88px] border-b", accent === "admin" ? "border-[rgba(255,255,255,0.08)]" : accent === "government" ? "border-[#1E293B]" : "border-white/10")}>
          <div className="flex flex-col justify-center">
            <Link href="/" className="font-brand text-3xl font-bold tracking-wide text-white drop-shadow-md leading-none">
              Circuvo
            </Link>
            <span className={cn("text-xs uppercase tracking-wider mt-1 font-semibold", accent === "government" ? "text-[#059669]" : "text-white/60")}>
              {roleLabel}
            </span>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto overflow-x-hidden pt-6">
          {sections.map((section, sIdx) => (
            <div key={sIdx} className="mb-6 last:mb-0">
              {section.section && (
                <h3 className={cn(
                  "px-6 mb-3 uppercase opacity-100",
                  accent === "admin" ? "!text-white/60 tracking-wider text-xs font-semibold" : accent === "government" ? "text-[#64748B] tracking-wider font-semibold text-xs" : "text-[10px] text-white/40 tracking-wider font-semibold"
                )}>
                  {section.section}
                </h3>
              )}
              <ul className="flex flex-col gap-1 px-4">
                {section.items.map((item) => {
                  const globalIndex = sections.slice(0, sIdx).reduce((acc, s) => acc + s.items.length, 0) + section.items.indexOf(item);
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
                          "group flex items-center gap-4 rounded-xl px-4 py-3 text-body-sm font-medium transition-all duration-200",
                          darkSurfaceFocusRing,
                          ringOffsetClasses[accent],
                          isActive
                            ? cn(activePillFillClasses[accent], (accent === "admin" || accent === "government") ? "text-[#FFFFFF]" : "text-neutral-0")
                            : accent === "user"
                            ? "text-white/60 hover:text-white hover:bg-role-user-700/30"
                            : accent === "admin"
                            ? "text-[#FFFFFF] hover:text-[#FFFFFF] hover:bg-[#5A189A]"
                            : accent === "government"
                            ? "text-[#94A3B8] hover:bg-[#1E293B] hover:text-white"
                            : "text-neutral-0/80 hover:text-neutral-0 hover:bg-white/5",
                          item.label === "Operations" && accent === "admin" && "!text-white/60 hover:!text-white/60"
                        )}
                      >
                        <div className={cn(
                          "flex items-center justify-center h-8 w-8 shrink-0 transition-colors", 
                          isActive ? (accent === "user" ? "text-role-user-500" : accent === "collector" ? "text-[#60A5FA]" : (accent === "admin" || accent === "government") ? "text-[#FFFFFF]" : "bg-white/20 rounded-full") : (accent === "user" ? "text-white/40 group-hover:text-white/80" : accent === "collector" ? "text-white/40 group-hover:text-white/80" : accent === "admin" ? "text-[#EDE9FE] group-hover:text-[#FFFFFF]" : accent === "government" ? "text-[#64748B] group-hover:text-white" : "bg-white/5 group-hover:bg-white/10 rounded-full"),
                          item.label === "Operations" && accent === "admin" && "!text-white/60 group-hover:!text-white/60"
                        )}>
                          <Icon icon={item.icon} size="sm" />
                        </div>
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-auto px-4 pb-4">
          
          <div className={cn("flex items-center justify-between p-3 rounded-xl transition-colors group mt-2 border border-transparent", accent === "admin" ? "hover:bg-[#4C1D95] hover:border-[rgba(255,255,255,0.08)]" : accent === "government" ? "hover:bg-[#1E293B]" : "hover:bg-white/5 hover:border-white/5")}>
            <Link href={accent === "collector" ? "/collector/profile" : accent === "admin" ? "/admin" : accent === "government" ? "/government/settings" : "/profile"} className="flex items-center gap-3 overflow-hidden flex-1">
              <Avatar
                name={user?.fullName || "User"}
                src={resolveAvatarUrl(user?.avatarUrl ?? null)}
                size="sm"
                accent={accent}
                className="shrink-0 ring-1 ring-white/20 group-hover:ring-white/40 transition-all"
              />
              <div className="flex flex-col overflow-hidden">
                <span className="truncate text-body-sm font-semibold text-white group-hover:text-white/90">
                  {user?.fullName || "User"}
                </span>
                <span className="text-caption text-white/50 truncate tracking-wide">{user?.email}</span>
              </div>
            </Link>
            <button
              onClick={() => {
                void logout()
                  .then(() => {
                    window.location.href = "/";
                  })
                  .catch(() => {
                    window.alert("Logout failed. Please check your connection and try again.");
                  });
              }}
              className="ml-2 shrink-0 text-white/40 transition-colors hover:text-white h-8 w-8 flex items-center justify-center rounded-md hover:bg-white/10"
              title="Log out"
            >
              <Icon icon={LogOut} size="sm" />
            </button>
          </div>
        </div>
      </nav>

      {/* Tablet — icon-only collapsed rail (md to just under lg, §6.4). Also
          used at lg+ when the desktop sidebar is manually collapsed. */}
      <nav
        aria-label="Primary (compact)"
        className={cn(
          "fixed top-0 bottom-0 left-0 z-50 hidden w-rail shrink-0 flex-col items-center overflow-y-auto overflow-x-hidden overscroll-contain lg:hidden md:flex",
          sidebarFillClasses[accent]
        )}
      >
        <div className={cn("flex h-16 w-full shrink-0 items-center justify-center border-b", accent === "admin" ? "border-[rgba(255,255,255,0.08)]" : accent === "government" ? "border-[#1E293B]" : "border-white/10")}>
          <Link href="/" className="font-brand text-3xl font-bold text-white drop-shadow-md" aria-label="Circuvo Home">
            W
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
                      ? cn(activePillFillClasses[accent], accent === "collector" ? "text-[#60A5FA]" : (accent === "admin" || accent === "government") ? "text-[#FFFFFF]" : "text-neutral-0")
                      : accent === "user"
                      ? "text-white/60 hover:text-white hover:bg-role-user-700/30"
                      : accent === "admin"
                      ? "text-[#D8D4FE] hover:text-[#FFFFFF] hover:bg-[#4C1D95]"
                      : accent === "government"
                      ? "text-[#94A3B8] hover:bg-[#1E293B] hover:text-white"
                      : "text-neutral-0/80 hover:text-neutral-0 hover:bg-white/5"
                  )}
                >
                  <Icon icon={item.icon} size="md" className={cn((accent === "admin" || accent === "government") && !isActive && "text-[#EDE9FE] group-hover:text-[#FFFFFF]", (accent === "admin" || accent === "government") && isActive && "text-[#FFFFFF]", item.label === "Operations" && accent === "admin" && "!text-white/60 group-hover:!text-white/60")} />
                </Link>
                {/* aria-hidden: the Link's own aria-label already conveys the accessible name —
                    otherwise some screen readers would announce this as a redundant second item. */}
                <span
                  role="tooltip"
                  aria-hidden="true"
                  className="pointer-events-none absolute left-full top-1/2 z-10 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-neutral-800 px-3 py-1 text-caption text-neutral-0 opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                >
                  {item.label}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto pb-4 flex flex-col items-center gap-2">
          {/* Profile link */}
          <Link
            href={accent === "collector" ? "/collector/profile" : accent === "admin" ? "/admin" : accent === "government" ? "/government/settings" : "/profile"}
            className={cn("group relative flex h-12 w-12 items-center justify-center rounded-full transition-colors border border-transparent", accent === "admin" ? "hover:bg-[#4C1D95] hover:border-[rgba(255,255,255,0.08)]" : accent === "government" ? "hover:bg-[#1E293B]" : "hover:bg-white/10 hover:border-white/5")}
            title="Your profile"
            aria-label="Your profile"
          >
            <Avatar
              name={user?.fullName || "User"}
              src={resolveAvatarUrl(user?.avatarUrl ?? null)}
              size="sm"
              accent={accent}
              className="ring-1 ring-white/20 group-hover:ring-white/40 transition-all"
            />
            <span
              role="tooltip"
              aria-hidden="true"
              className="pointer-events-none absolute left-full top-1/2 z-10 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-neutral-800 px-3 py-1 text-caption text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
            >
              {user?.fullName || "Profile"}
            </span>
          </Link>

          {/* Logout */}
          <button
            onClick={() => {
              void logout()
                .then(() => {
                  window.location.href = "/";
                })
                .catch(() => {
                  window.alert("Logout failed. Please check your connection and try again.");
                });
            }}
            className={cn("group relative flex h-12 w-12 items-center justify-center rounded-full text-white/80 transition-colors border border-transparent", accent === "admin" ? "hover:bg-[#4C1D95] hover:border-[rgba(255,255,255,0.08)] hover:text-[#FFFFFF]" : accent === "government" ? "hover:bg-[#1E293B] hover:text-white" : "hover:bg-white/10 hover:text-white hover:border-white/5")}
            title="Log out"
          >
            <Icon icon={LogOut} size="md" />
            <span
              role="tooltip"
              aria-hidden="true"
              className="pointer-events-none absolute left-full top-1/2 z-10 ml-2 -translate-y-1/2 whitespace-nowrap rounded-md bg-neutral-800 px-3 py-1 text-caption text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
            >
              Log out
            </span>
          </button>
        </div>
      </nav>

      {/* Backdrop — closes drawer on tap outside */}
      {isMoreOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={() => setIsMoreOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Slide-up drawer */}
      <div
        role="dialog"
        aria-label="More navigation"
        // Only a modal while open. Closed, it's merely slid off-screen, so it must
        // also be hidden + inert — otherwise screen readers treat the whole page
        // as blocked by an invisible dialog and nothing on the page is reachable.
        aria-modal={isMoreOpen ? true : undefined}
        aria-hidden={isMoreOpen ? undefined : true}
        inert={!isMoreOpen}
        className={cn(
          "fixed inset-x-0 bottom-20 z-50 md:hidden rounded-t-3xl shadow-2xl border-t border-white/10 transition-transform duration-300 ease-out overflow-y-auto",
          sidebarFillClasses[accent],
          isMoreOpen ? "translate-y-0" : "translate-y-[calc(100%+5rem)]"
        )}
        style={{ maxHeight: "calc(85dvh - 5rem)" }}
      >
        {/* Drag handle */}
        <div className="flex justify-center pt-3 pb-2">
          <div className="w-10 h-1 rounded-full bg-white/30" />
        </div>

        {/* Profile card */}
        <div className={cn("px-4 pt-2 pb-4 border-b", accent === "admin" ? "border-[rgba(255,255,255,0.08)]" : accent === "government" ? "border-[#1E293B]" : "border-white/10")}>
          <Link
            href={accent === "collector" ? "/collector/profile" : accent === "admin" ? "/admin" : accent === "government" ? "/government/settings" : "/profile"}
            onClick={() => setIsMoreOpen(false)}
            className={cn("flex items-center gap-3 p-3 rounded-2xl transition-colors", accent === "admin" ? "hover:bg-[#4C1D95] active:bg-[#4C1D95]" : accent === "government" ? "hover:bg-[#1E293B] active:bg-[#1E293B]" : "hover:bg-white/5 active:bg-white/10")}
          >
            <Avatar
              name={user?.fullName || "User"}
              src={resolveAvatarUrl(user?.avatarUrl ?? null)}
              size="md"
              accent={accent}
              className="shrink-0 ring-2 ring-white/20"
            />
            <div className="flex flex-col overflow-hidden">
              <span className="truncate text-sm font-semibold text-white">{user?.fullName || "User"}</span>
              <span className="text-xs text-white/50 tracking-wide">{user?.email} · View Profile</span>
            </div>
            <ChevronRight className="ml-auto h-4 w-4 text-white/30 shrink-0" />
          </Link>
        </div>

        {/* Overflow nav sections */}
        <div className="px-4 py-4 space-y-5">
          {drawerSections.map((section, sIdx) => (
            <div key={sIdx}>
              {section.section && (
                <h3 className={cn(
                  "px-3 mb-3 uppercase opacity-100",
                  accent === "admin" ? "!text-white/60 tracking-wider text-xs font-semibold" : "text-[10px] text-white/40 tracking-wider font-semibold"
                )}>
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
                        onClick={() => setIsMoreOpen(false)}
                        aria-current={isActive ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-4 px-3 py-3 rounded-xl text-sm font-medium transition-colors",
                          darkSurfaceFocusRing,
                          ringOffsetClasses[accent],
                          isActive
                            ? cn(activePillFillClasses[accent], (accent === "admin" || accent === "government") ? "text-[#FFFFFF]" : "text-white")
                            : accent === "admin" ? "text-[#FFFFFF] hover:text-[#FFFFFF] hover:bg-[#5A189A] active:bg-[#5A189A]" : accent === "government" ? "text-[#94A3B8] hover:text-white hover:bg-[#1E293B] active:bg-[#1E293B]" : "text-white/70 hover:text-white hover:bg-white/5 active:bg-white/10",
                          item.label === "Operations" && accent === "admin" && "!text-white/60 hover:!text-white/60 active:!text-white/60"
                        )}
                      >
                        <div className={cn(
                          "flex items-center justify-center h-8 w-8 shrink-0",
                          isActive ? ((accent === "admin" || accent === "government") ? "text-[#FFFFFF]" : "text-white") : ((accent === "admin" || accent === "government") ? "text-[#EDE9FE] group-hover:text-[#FFFFFF]" : "text-white/40"),
                          item.label === "Operations" && accent === "admin" && "!text-white/60 group-hover:!text-white/60"
                        )}>
                          <Icon icon={item.icon} size="sm" />
                        </div>
                        <span>{item.label}</span>
                        {isActive && (
                          <div className="ml-auto w-1.5 h-1.5 rounded-full bg-current opacity-70" />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Logout */}
        {showLogoutInDrawer && (
          <div className={cn("px-4 pb-3 pt-2 border-t flex flex-col gap-2", accent === "admin" ? "border-[rgba(255,255,255,0.08)]" : accent === "government" ? "border-[#1E293B]" : "border-white/10")}>
            
            <button
              type="button"
              onClick={() => {
                void logout()
                  .then(() => {
                    window.location.href = "/";
                  })
                  .catch(() => {
                    window.alert("Logout failed. Please check your connection and try again.");
                  });
              }}
              className={cn("flex w-full items-center gap-4 px-3 py-3 rounded-xl transition-colors text-sm font-medium", accent === "admin" ? "text-[#FFFFFF] hover:text-[#FFFFFF] hover:bg-[#5A189A] active:bg-[#5A189A]" : accent === "government" ? "text-[#94A3B8] hover:text-white hover:bg-[#1E293B] active:bg-[#1E293B]" : "text-white/60 hover:text-white hover:bg-white/5 active:bg-white/10")}
            >

              <div className="flex items-center justify-center h-8 w-8 shrink-0 text-white/40">
                <Icon icon={LogOut} size="sm" />
              </div>
              <span>Log out</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom tab bar */}
      <div className="fixed inset-x-4 bottom-4 z-50 md:hidden">
        <nav
          aria-label="Primary (mobile)"
          className="flex h-16 items-stretch rounded-2xl glass-panel-dark shadow-lg border border-white/10 overflow-hidden"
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
                      "flex h-full w-full flex-col items-center justify-center gap-1 text-caption transition-colors overflow-hidden px-1",
                      lightSurfaceFocusRing,
                      isActive
                        ? (accent === "user" ? "text-white bg-role-user-700/50 border-t-2 border-role-user-500" : accent === "collector" ? "text-white bg-[#243B5A] border-t-2 border-[#3B82F6]" : accent === "government" ? "text-white bg-[#166534] border-t-2 border-[#22C55E]" : "text-white bg-white/10")
                        : (accent === "user" ? "text-white/60 hover:text-white hover:bg-role-user-700/30" : accent === "government" ? "text-[#94A3B8] hover:text-white hover:bg-[#1E293B]" : "text-white/60 hover:text-white hover:bg-white/5")
                    )}
                  >
                    <div className={cn(
                      "flex items-center justify-center h-8 w-8 shrink-0 transition-colors",
                      isActive ? (accent === "user" ? "text-role-user-500" : accent === "collector" ? "text-[#60A5FA]" : accent === "government" ? "text-[#22C55E]" : "bg-white/20 rounded-full") : "bg-transparent",
                      item.label === "Operations" && accent === "admin" && "!text-white/60"
                    )}>
                      <Icon icon={item.icon} size="sm" className="shrink-0" />
                    </div>
                    <span className={cn("w-full truncate text-center leading-tight", simpleMobile ? "text-[13px] font-semibold" : "text-[10px]")}>{item.label}</span>
                  </Link>
                </li>
              );
            })}

            {/* More button — not needed when every page is already a tab (household). */}
            {!simpleMobile && <li className="flex-1 overflow-hidden">
              <button
                type="button"
                onClick={() => setIsMoreOpen((prev) => !prev)}
                aria-expanded={isMoreOpen}
                aria-haspopup="dialog"
                aria-label="More options"
                className={cn(
                  "flex h-full w-full flex-col items-center justify-center gap-1 text-caption transition-colors overflow-hidden px-1",
                  lightSurfaceFocusRing,
                  isMoreOpen
                    ? (accent === "user" ? "text-white bg-role-user-700/50 border-t-2 border-role-user-500" : accent === "government" ? "text-white bg-[#166534] border-t-2 border-[#22C55E]" : "text-white bg-white/10 border-t-2 border-white/30")
                    : (accent === "user" ? "text-white/60 hover:text-white hover:bg-role-user-700/30" : accent === "government" ? "text-[#94A3B8] hover:text-white hover:bg-[#1E293B]" : "text-white/60 hover:text-white hover:bg-white/5")
                )}
              >
                <div className="flex items-center justify-center h-8 w-8 shrink-0">
                  <Icon icon={isMoreOpen ? X : MoreHorizontal} size="sm" className="shrink-0" />
                </div>
                <span className="w-full truncate text-center text-[10px] leading-tight">More</span>
              </button>
            </li>}
          </ul>
        </nav>
      </div>
    </>
  );
}
