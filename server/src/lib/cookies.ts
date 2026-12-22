import { randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import type { Role } from "@prisma/client";
import { secureCookieOptions } from "../middleware/security";
import type { TokenPair } from "./authTokens";
import { env } from "./env";
import {
  KNOWN_DEVICES_COOKIE,
  KNOWN_DEVICE_MAX_AGE_MS,
  buildKnownDeviceCookieValue,
  isKnownDeviceInCookie,
} from "./knownDevices";

export { KNOWN_DEVICES_COOKIE };

export const OAUTH_STATE_COOKIE = "oauth_state";
export const OAUTH_CODE_VERIFIER_COOKIE = "oauth_code_verifier";

/**
 * Each web portal keeps its own session so a household, a collector, an
 * admin and a government officer can all be signed in in one browser
 * without overwriting each other. The web app names its portal in this
 * header; clients that don't (the mobile app) use the single legacy session.
 */
export type Portal = "user" | "collector" | "dealer" | "admin" | "government";
export const PORTAL_HEADER = "x-circuvo-portal";
const PORTALS: readonly Portal[] = ["user", "collector", "dealer", "admin", "government"];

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

/** The portal a request is for, or null for the legacy single session (mobile). */
export function requestPortal(req: Request): Portal | null {
  const value = req.headers[PORTAL_HEADER];
  return typeof value === "string" && (PORTALS as readonly string[]).includes(value) ? (value as Portal) : null;
}

/** Where a fresh sign-in should be stored: the role's own portal for web, legacy for mobile. */
export function loginPortal(req: Request, role: Role): Portal | null {
  return requestPortal(req) ? portalForRole(role) : null;
}

/**
 * Staff sign in only on their own page: admins on /admin/login, government officers on
 * /government/login, and those two pages accept nobody else. Public accounts (household,
 * collector, dealer) use the shared login and the mobile app, which never sign staff in.
 * Returns the page this role belongs on when the request came from the wrong one, else null.
 */
export function wrongSignInPortal(req: Request, role: Role): "admin" | "government" | "public" | null {
  const page = requestPortal(req);
  const own = portalForRole(role);
  const staff = own === "admin" || own === "government";
  if (page === "admin" || page === "government") return page === own ? null : staff ? own : "public";
  return staff ? own : null;
}

export function cookieNames(portal: Portal | null) {
  const suffix = portal ? `_${portal}` : "";
  return { access: `access_token${suffix}`, refresh: `refresh_token${suffix}`, csrf: `csrf_token${suffix}` };
}

function parseDurationMs(duration: string): number {
  const match = /^(\d+)\s*(ms|s|m|h|d)?$/.exec(duration.trim());
  if (!match) {
    throw new Error(`Unrecognized duration format: "${duration}"`);
  }
  const value = Number(match[1]);
  const unit = match[2] ?? "ms";
  const unitMs: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * unitMs[unit];
}

function accessTokenMaxAge(): number {
  return parseDurationMs(env.JWT_ACCESS_EXPIRES_IN);
}

function refreshTokenMaxAge(): number {
  return parseDurationMs(env.JWT_REFRESH_EXPIRES_IN);
}

export function setAuthCookies(res: Response, tokens: TokenPair, portal: Portal | null): void {
  const names = cookieNames(portal);
  res.cookie(names.access, tokens.accessToken, {
    ...secureCookieOptions,
    maxAge: accessTokenMaxAge(),
  });
  res.cookie(names.refresh, tokens.refreshToken, {
    ...secureCookieOptions,
    maxAge: refreshTokenMaxAge(),
  });
  res.cookie(names.csrf, randomBytes(32).toString("hex"), {
    ...secureCookieOptions,
    httpOnly: false,
    maxAge: refreshTokenMaxAge(),
  });
}

/** Swap only the short-lived access cookie (e.g. after email verification changes its claims). */
export function setAccessCookie(res: Response, accessToken: string, portal: Portal | null): void {
  res.cookie(cookieNames(portal).access, accessToken, { ...secureCookieOptions, maxAge: accessTokenMaxAge() });
}

/** Signs out only this portal's session; the others stay signed in. */
export function clearAuthCookies(res: Response, portal: Portal | null): void {
  const names = cookieNames(portal);
  res.clearCookie(names.access, secureCookieOptions);
  res.clearCookie(names.refresh, secureCookieOptions);
  res.clearCookie(names.csrf, { ...secureCookieOptions, httpOnly: false });
}

export function isKnownDeviceForUser(req: Request, userId: string): boolean {
  const rawCookie = typeof req.cookies?.[KNOWN_DEVICES_COOKIE] === "string"
    ? req.cookies[KNOWN_DEVICES_COOKIE]
    : undefined;
  return isKnownDeviceInCookie(rawCookie, userId, env.JWT_REFRESH_SECRET);
}

/** Records a browser device token persistently across logouts so returning sign-ins stay silent. */
export function recordKnownDeviceCookie(req: Request, res: Response, userId: string): boolean {
  const rawCookie = typeof req.cookies?.[KNOWN_DEVICES_COOKIE] === "string"
    ? req.cookies[KNOWN_DEVICES_COOKIE]
    : undefined;
  const { knownBefore, cookieValue } = buildKnownDeviceCookieValue(rawCookie, userId, env.JWT_REFRESH_SECRET);
  res.cookie(KNOWN_DEVICES_COOKIE, cookieValue, {
    ...secureCookieOptions,
    maxAge: KNOWN_DEVICE_MAX_AGE_MS,
  });
  return knownBefore;
}
