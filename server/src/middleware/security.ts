import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { env } from "../lib/env";

export const helmetMiddleware = helmet();

export function noStoreMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader("Cache-Control", "no-store");
  next();
}

export const generalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test",
  message: {
    error: "Too many attempts. Please try again later.",
  },
});

/**
 * In production the frontend (circuvo.bmrauf.me) and the API
 * (api.circuvo.bmrauf.me) are on different subdomains.
 * Setting the cookie domain to the shared parent (e.g. .bmrauf.me)
 * lets the browser send auth cookies to both.
 * In development we leave domain undefined so cookies bind to localhost.
 */
function getCookieDomain(): string | undefined {
  if (env.NODE_ENV !== "production") return undefined;
  try {
    const origin = env.CLIENT_ORIGIN[0];
    const hostname = new URL(origin).hostname; // e.g. "circuvo.bmrauf.me"
    const parts = hostname.split(".");
    // Return the top-two labels as the shared domain: "bmrauf.me"
    if (parts.length >= 2) {
      return "." + parts.slice(-2).join(".");
    }
    return "." + hostname;
  } catch {
    return undefined;
  }
}

export const secureCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  domain: getCookieDomain(),
};
