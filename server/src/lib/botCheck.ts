import type { NextFunction, Request, Response } from "express";
import { env } from "./env";
import { logger } from "./logger";
import { sendError } from "./apiResponse";

/**
 * Cloudflare Turnstile (free, unlimited) on endpoints bots love: signup and
 * password-reset emails cost money and spam real inboxes. Disabled while
 * TURNSTILE_SECRET_KEY is blank. The token comes in the `cf-turnstile-response`
 * header or body field.
 */
export async function requireHuman(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (!env.TURNSTILE_SECRET_KEY) return next();

  const token = String(req.headers["cf-turnstile-response"] ?? req.body?.turnstileToken ?? "");
  if (!token) {
    sendError(res, 400, "BOT_CHECK_REQUIRED", "Please complete the security check.");
    return;
  }
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token, remoteip: req.ip ?? "" }),
      signal: AbortSignal.timeout(5000),
    });
    const result = (await r.json()) as { success?: boolean };
    if (result.success) return next();
  } catch (err) {
    // Fail closed: an outage at the verifier must not open the door to bots.
    logger.error({ err }, "Turnstile verification failed");
  }
  sendError(res, 400, "BOT_CHECK_FAILED", "Security check failed. Please try again.");
}
