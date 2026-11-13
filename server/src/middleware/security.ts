import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import rateLimit, { ipKeyGenerator, type Options, type Store, type IncrementResponse } from "express-rate-limit";
import { env } from "../lib/env";
import { redis } from "../lib/redis";
import { normalizeAccountRateLimitKey } from "../lib/pinAuth";

// The API only ever returns JSON (plus 303 redirects), so it can run the
// strictest CSP: nothing may load or execute from an API response.
export const helmetMiddleware = helmet({
  contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  crossOriginResourcePolicy: { policy: "same-site" },
  hsts: env.NODE_ENV === "production" ? { maxAge: 63072000, includeSubDomains: true, preload: true } : false,
});

export function noStoreMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader("Cache-Control", "no-store");
  next();
}

/**
 * Shared counter store so limits hold across every API instance. Without
 * Redis each process counts on its own (fine for one instance only).
 */
class RedisStore implements Store {
  windowMs = 60_000;
  constructor(public prefix: string) {}
  init(options: Options) {
    this.windowMs = options.windowMs;
  }
  async increment(key: string): Promise<IncrementResponse> {
    const k = this.prefix + key;
    const [[, hits], [, ttl]] = (await redis!.multi().incr(k).pttl(k).exec()) as [[null, number], [null, number]];
    if (ttl < 0) await redis!.pexpire(k, this.windowMs);
    return { totalHits: hits, resetTime: new Date(Date.now() + (ttl > 0 ? ttl : this.windowMs)) };
  }
  async decrement(key: string) {
    await redis!.decr(this.prefix + key);
  }
  async resetKey(key: string) {
    await redis!.del(this.prefix + key);
  }
}

const isDevOrTest = () => env.NODE_ENV === "test" || env.NODE_ENV === "development";

function limiter(name: string, windowMs: number, limit: number, extra: Partial<Options> = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    store: redis ? new RedisStore(`rl:${name}:`) : undefined,
    // Dev: every tab/role on one machine shares an IP — don't lock yourself out.
    skip: isDevOrTest,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: "RATE_LIMITED", message: "Too many requests. Please slow down and try again shortly." } });
    },
    ...extra,
  });
}

/** Every request, per IP. Sized for a busy household/collector session with live polling. */
export const generalRateLimiter = limiter("general", 15 * 60 * 1000, env.RATE_LIMIT_GENERAL_PER_15M);

/**
 * Credential and code endpoints, per IP. Kept moderate because mobile
 * carriers (CGNAT) put many real users behind one IP; the per-account
 * limiter below is what actually stops brute force.
 */
export const authRateLimiter = limiter("auth", 15 * 60 * 1000, 30);

function fallbackIpKey(req: Request): string {
  return req.ip ? ipKeyGenerator(req.ip) : "unknown";
}

/**
 * Same endpoints keyed by the account being targeted, so a botnet rotating
 * IPs still can't hammer one email/phone (credential stuffing, code guessing).
 */
export const accountRateLimiter = limiter("acct", 60 * 60 * 1000, 10, {
  // Only failures count, so a real user who signs in normally is never throttled.
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const normalized = normalizeAccountRateLimitKey(
      req.body?.identifier ?? req.body?.phone ?? req.body?.email ?? req.user?.id,
    );
    return normalized ? `id:${normalized}` : `ip:${fallbackIpKey(req)}`;
  },
});

/**
 * Daily cap on failed attempts per account. A 4-digit PIN has 10,000 values:
 * 10/hour alone allows ~240/day (cracked in ~3 weeks); 30/day pushes that to ~5 months.
 */
export const accountDailyRateLimiter = limiter("acctday", 24 * 60 * 60 * 1000, 30, {
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const normalized = normalizeAccountRateLimitKey(
      req.body?.identifier ?? req.body?.phone ?? req.body?.email ?? req.user?.id,
    );
    return normalized ? `id:${normalized}` : `ip:${fallbackIpKey(req)}`;
  },
});

/** Image upload / AI analysis: memory heavy (sharp) and billed per call (Gemini, Cloudinary). */
export const uploadRateLimiter = limiter("upload", 15 * 60 * 1000, 20);

/**
 * Per-account daily budget for calls we pay for per use (Gemini vision +
 * Cloudinary storage). IP limits alone don't cap cost: one account on many
 * IPs, or many accounts on one, still get a fixed daily allowance each.
 */
export const aiDailyQuota = limiter("ai-day", 24 * 60 * 60 * 1000, env.AI_CALLS_PER_USER_PER_DAY, {
  keyGenerator: (req) => `u:${req.user?.id ?? fallbackIpKey(req)}`,
});
export const photoDailyQuota = limiter("photo-day", 24 * 60 * 60 * 1000, env.PHOTO_UPLOADS_PER_USER_PER_DAY, {
  limit: (req) =>
    req.user?.role === "COLLECTOR"
      ? Math.max(env.PHOTO_UPLOADS_PER_USER_PER_DAY * 3, 120)
      : env.PHOTO_UPLOADS_PER_USER_PER_DAY,
  keyGenerator: (req) => `u:${req.user?.id ?? fallbackIpKey(req)}`,
});

/** Writes that notify other people (offers, messages, complaints) — spam control. */
export const writeRateLimiter = limiter("write", 60 * 1000, 30);

/** Unauthenticated public endpoints (landing stats, feedback). */
export const publicRateLimiter = limiter("public", 60 * 1000, 30);

// Host-only cookies by default. Set COOKIE_DOMAIN (e.g. ".circuvo.com") only
// when web and API live on sibling subdomains of a domain you own — never a
// shared suffix like .onrender.com/.vercel.app, which browsers reject.
export const secureCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  domain: env.COOKIE_DOMAIN || undefined,
};
