import type { NextFunction, Request, Response } from "express";
import type { Role } from "@prisma/client";
import { prisma } from "./prisma";
import { cached, invalidateCache } from "./cache";
import { sendError } from "./apiResponse";

/**
 * Collectors and dealers can use nothing but their own profile until an admin approves them,
 * and again after they change sensitive details (status goes back to PENDING). The API is the
 * boundary: every requireAuth route checks this, the web and mobile lock screens only explain it.
 */
const APPROVAL_TTL_SECONDS = 30;
const key = (userId: string) => `approval:${userId}`;

export function needsApproval(role: Role): boolean {
  return role === "COLLECTOR" || role === "DEALER";
}

export async function isAccountApproved(userId: string, role: Role): Promise<boolean> {
  if (!needsApproval(role)) return true;
  return cached(key(userId), APPROVAL_TTL_SECONDS, async () => {
    const profile =
      role === "COLLECTOR"
        ? await prisma.collectorProfile.findUnique({ where: { userId }, select: { verificationStatus: true } })
        : await prisma.dealerProfile.findUnique({ where: { userId }, select: { verificationStatus: true } });
    return profile?.verificationStatus === "APPROVED";
  });
}

/** Call after any change to a collector's or dealer's approval, so the lock follows at once. */
export function invalidateAccountApproval(userId: string): Promise<void> {
  return invalidateCache(key(userId));
}

// What a locked account may still use: sign-in and session, its own profile (to complete it),
// notifications (to hear the decision) and support chat. Prefixes under /api/v1.
const OPEN_WHILE_LOCKED = ["/auth/", "/users/me", "/dealers/me", "/notifications", "/support/", "/catalog", "/landing/"];
// Under /users/me but part of working, not of the profile.
const CLOSED_WHILE_LOCKED = ["/users/me/collector-availability"];

export function openWhileLocked(originalUrl: string): boolean {
  const path = originalUrl.split("?")[0].replace(/^\/api\/v1/, "");
  if (CLOSED_WHILE_LOCKED.some((p) => path === p || path.startsWith(`${p}/`))) return false;
  return OPEN_WHILE_LOCKED.some((p) => (p.endsWith("/") ? path.startsWith(p) : path === p || path.startsWith(`${p}/`)));
}

/** Runs after authentication (req.user set). */
export async function approvalGate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const user = req.user;
  if (!user || !needsApproval(user.role) || openWhileLocked(req.originalUrl)) {
    next();
    return;
  }
  try {
    if (await isAccountApproved(user.id, user.role)) {
      next();
      return;
    }
  } catch (err) {
    next(err);
    return;
  }
  sendError(res, 403, "ACCOUNT_NOT_APPROVED", "Your account is waiting for admin approval. Complete your profile to continue.");
}
