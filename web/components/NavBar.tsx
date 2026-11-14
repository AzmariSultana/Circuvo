"use client";

import * as React from "react";
import { Menu, X } from "lucide-react";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

export type RoleAccent = "user" | "collector" | "dealer" | "admin" | "government";

interface NavLink {
  label: string;
  href: string;
  active?: boolean;
}

export interface NavBarProps {
  brand?: React.ReactNode;
  desktopContext?: React.ReactNode;
  links?: NavLink[];
  actions?: React.ReactNode;
  accent?: RoleAccent;
  className?: string;
  /**
   * Dashboard shells render a fixed-width sidebar/rail pinned to the true left edge, so
   * centering this header within `max-w-content` leaves a large empty gap between the
   * actions and the real right edge on wide viewports. Set true to render edge-to-edge instead.
   */
  edgeToEdge?: boolean;
  /** Breakpoint at which to hide the brand when no top-nav links exist (because the sidebar shows it). Defaults to "md". */
  hideBrandFrom?: "md" | "lg";
  mobileFooter?: React.ReactNode;
}

const accentActiveTextClasses: Record<RoleAccent, string> = {
  user: "text-primary-700",
  collector: "text-primary-700",
  dealer: "text-primary-700",
  admin: "text-primary-700",
  government: "text-primary-700",
};

const accentUnderlineClasses: Record<RoleAccent, string> = {
  user: "border-primary-600",
  collector: "border-primary-600",
  dealer: "border-primary-600",
  admin: "border-primary-600",
  government: "border-primary-600",
};

const accentHoverTextClasses: Record<RoleAccent, string> = {
  user: "hover:text-primary-700",
  collector: "hover:text-primary-700",
  dealer: "hover:text-primary-700",
  admin: "hover:text-primary-700",
  government: "hover:text-primary-700",
};

export function NavBar({
  brand,
  desktopContext,
  links = [],
  actions,
  accent = "user",
  className,
  edgeToEdge = false,
  hideBrandFrom = "md",
  mobileFooter,
}: NavBarProps) {
  const t = useTranslations("topNav");
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const mobileMenuId = React.useId();
  const hasLinks = links.length > 0;
  const [scrolled, setScrolled] = React.useState(false);
  const [activeSection, setActiveSection] = React.useState<string>("");
  const pathname = usePathname();

  React.useEffect(() => {
    // Hysteresis (enter at 24px, exit at 8px) so a 1-2px scroll-anchoring
    // correction near a single threshold can't flip this back and forth.
    const handleScroll = () => {
      setScrolled((prev) => {
        if (prev) return window.scrollY > 8;
        return window.scrollY > 24;
      });
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  React.useEffect(() => {
    const sectionIds = links
      .map(link => link.href)
      .filter(href => href.includes("#"))
      .map(href => href.split("#")[1]);

    if (sectionIds.length === 0) return;

    // Track every visible tracked section so the highlight clears when the
    // reader scrolls into an untracked part of the page (hero, pricing, ...).
    const visible = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) visible.add(entry.target.id);
          else visible.delete(entry.target.id);
        });
        setActiveSection(sectionIds.find((id) => visible.has(id)) ?? "");
      },
      // A band across the middle of the viewport: works for sections taller than the screen,
      // where a 0.5 visibility threshold could never be reached.
      { rootMargin: "-45% 0px -45% 0px" }
    );

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [links]);

  return (
    <header className={cn(
      "sticky top-0 z-50 w-full transition-all duration-300 border-b border-[#DFECE5]",
      scrolled ? "bg-white/95 backdrop-blur-md shadow-sm" : "bg-white",
      className
    )}>
      <div className={cn(
        "flex h-[72px] w-full items-center justify-between gap-3 sm:gap-4",
        edgeToEdge ? "px-4 md:px-6 lg:px-8 w-full" : "px-4 sm:px-6 md:px-12 lg:px-16 mx-auto max-w-content"
      )}>
        <div
          className={cn(
            "flex items-center gap-6 lg:gap-8 min-w-0 shrink-0",
            !hasLinks && !desktopContext && (hideBrandFrom === "lg" ? "lg:hidden" : "md:hidden"),
          )}
        >
          <div
            className={cn(
              "flex items-center min-w-0 shrink-0",
              !hasLinks && Boolean(desktopContext) && (hideBrandFrom === "lg" ? "lg:hidden" : "md:hidden"),
            )}
          >
            {brand}
          </div>

          {desktopContext && (
            <div
              className={cn(
                "hidden min-w-0 items-center gap-3",
                hideBrandFrom === "lg" ? "lg:flex" : "md:flex",
              )}
            >
              {desktopContext}
            </div>
          )}

          {hasLinks && (
            <nav aria-label={t("primaryNavLabel")} className="hidden lg:block">
              <ul className="flex items-center gap-6">
              {links.map((link) => {
                const hash = link.href.includes("#") ? link.href.split("#")[1] : null;
                const isHashMatch = hash && activeSection === hash;
                const isPathMatch = pathname === link.href;
                const isActive = link.active || isHashMatch || isPathMatch;
                
                return (
                  <li key={link.href}>
                    <a
                      href={link.href}
                      aria-current={isActive ? "page" : undefined}
                      onClick={(e) => {
                        if (hash) {
                          const el = document.getElementById(hash);
                          if (el) {
                            e.preventDefault();
                            el.scrollIntoView({ behavior: "smooth" });
                            setActiveSection(hash);
                          }
                        }
                      }}
                      className={cn(
                        "text-[16px] text-neutral-600 transition-all duration-300 relative group py-1",
                        accentHoverTextClasses[accent],
                        isActive && [accentActiveTextClasses[accent], "font-semibold"]
                      )}
                    >
                      {link.label}
                      <span className={cn(
                        "absolute bottom-0 left-0 w-full h-0.5 transform origin-left transition-transform duration-300",
                        isActive ? "scale-x-100 bg-current" : "scale-x-0 group-hover:scale-x-100 bg-current",
                      )} />
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 ml-auto">
          {actions}

          {hasLinks && (
            <button
              type="button"
              className="h-10 w-10 flex items-center justify-center rounded-full border border-[#DFECE5] bg-[#F7FCF9] text-[#152822] hover:bg-[#EFF9F4] lg:hidden shrink-0"
              aria-expanded={mobileOpen}
              aria-controls={mobileMenuId}
              aria-label={mobileOpen ? t("closeMenu") : t("openMenu")}
              onClick={() => setMobileOpen((open) => !open)}
            >
              <Icon icon={mobileOpen ? X : Menu} size="md" />
            </button>
          )}
        </div>
      </div>

      {mobileOpen && hasLinks && (
        <nav id={mobileMenuId} aria-label={t("primaryNavLabel")} className="border-t border-[#DFECE5] bg-white lg:hidden absolute w-full left-0 top-full shadow-lg">
          <ul className="flex flex-col gap-1 px-4 py-3">
            {links.map((link) => {
              const hash = link.href.includes("#") ? link.href.split("#")[1] : null;
              const isHashMatch = hash && activeSection === hash;
              const isPathMatch = pathname === link.href;
              const isActive = link.active || isHashMatch || isPathMatch;
              
              return (
                <li key={link.href}>
                  <a
                    href={link.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={(e) => {
                      if (hash) {
                        const el = document.getElementById(hash);
                        if (el) {
                          e.preventDefault();
                          el.scrollIntoView({ behavior: "smooth" });
                          setActiveSection(hash);
                        }
                      }
                      setMobileOpen(false);
                    }}
                    className={cn(
                      "flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-[15px] text-[#152822] transition-colors",
                      accentHoverTextClasses[accent],
                      isActive && [accentActiveTextClasses[accent], "bg-[#EFF9F4] font-semibold"]
                    )}
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
          {mobileFooter && <div onClick={() => setMobileOpen(false)}>{mobileFooter}</div>}
        </nav>
      )}
    </header>
  );
}
