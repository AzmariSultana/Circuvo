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
  // Same reasoning as authRateLimiter: this is keyed by IP, and every open
  // tab/role/incognito window during local dev shares one IP. A dev-server
  // restart makes all of them reconnect and re-fetch at once, which alone
  // can burn through 300/15min and 429-lock every tab until the window
  // resets — not something we want to rate-limit against in development.
  skip: () => env.NODE_ENV === "test" || env.NODE_ENV === "development",
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.NODE_ENV === "test" || env.NODE_ENV === "development",
  message: {
    error: "Too many attempts. Please try again later.",
  },
});

// Tighter limit for image upload / AI analysis endpoints — these are
// memory-intensive (sharp + Gemini) so we cap at 20 per 15 min per IP.
export const uploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many upload requests. Please try again later.",
  },
});

function getCookieDomain(): string | undefined {
  if (env.NODE_ENV !== "production") return undefined;
  try {
    const origin = env.CLIENT_ORIGIN[0];
    const hostname = new URL(origin).hostname;
    const parts = hostname.split(".");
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
