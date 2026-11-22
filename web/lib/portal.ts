import type { Role } from "./api/auth";

/**
 * Household, collector, admin and government each keep their own session in
 * the browser, so all four can be signed in at once. Every API call names its
 * portal (x-circuvo-portal) and the server picks that portal's cookies.
 */
export type Portal = "user" | "collector" | "dealer" | "admin" | "government";

const PORTAL_BY_ROLE: Record<Role, Portal> = {
  USER: "user",
  COLLECTOR: "collector",
  DEALER: "dealer",
  ADMIN: "admin",
  GOVERNMENT: "government",
};

export function portalForRole(role: Role): Portal {
  return PORTAL_BY_ROLE[role];
}

/** Portal implied by a URL, or null for shared pages (home, login, receipt…). */
export function portalFromPath(pathname: string): Portal | null {
  if (pathname.startsWith("/admin")) return "admin";
  if (pathname.startsWith("/government")) return "government";
  if (pathname.startsWith("/collector")) return "collector";
  if (pathname.startsWith("/dealer")) return "dealer";
  if (/^\/(dashboard|profile|referrals|vision-ai)(\/|$)/.test(pathname)) return "user";
  return null;
}

const KEY = "circuvo.portal";

/** Remember which portal this tab last used, for shared pages. */
export function rememberPortal(portal: Portal): void {
  try {
    sessionStorage.setItem(KEY, portal);
    localStorage.setItem(KEY, portal);
  } catch {
    // storage blocked (private mode): path-based detection still works
  }
}

function rememberedPortal(): Portal | null {
  try {
    const value = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
    return value === "user" || value === "collector" || value === "dealer" || value === "admin" || value === "government"
      ? value
      : null;
  } catch {
    return null;
  }
}

/**
 * Portal named by a shared page's `?redirect=` target (e.g. /verify-email?redirect=/profile is the
 * household's page), so it uses the session of the portal the visitor came from.
 */
function portalFromRedirect(): Portal | null {
  try {
    const target = new URLSearchParams(window.location.search).get("redirect");
    return target && target.startsWith("/") ? portalFromPath(target) : null;
  } catch {
    return null;
  }
}

/**
 * The portal for the current page: from the URL, else the page it will return to, else this tab's
 * last portal, else household.
 */
export function currentPortal(): Portal {
  if (typeof window === "undefined") return "user";
  return portalFromPath(window.location.pathname) ?? portalFromRedirect() ?? rememberedPortal() ?? "user";
}
