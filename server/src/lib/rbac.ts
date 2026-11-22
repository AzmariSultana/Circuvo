import type { NextFunction, Request, Response } from "express";
import type { Role, CityCorporation } from "@prisma/client";
import { verifyAccessToken } from "./jwt";
import { sendError } from "./apiResponse";
import { cookieNames, portalForRole, requestPortal } from "./cookies";
import { approvalGate } from "./accountApproval";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: Role;
        cityCorporation?: CityCorporation;
      };
    }
  }
}

function authenticate(req: Request, res: Response, next: NextFunction, allowIncompleteAccount: boolean): void {
  const portal = requestPortal(req);
  const token = req.cookies?.[cookieNames(portal).access];
  if (!token) {
    sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
    return;
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    sendError(res, 401, "UNAUTHENTICATED", "Your session has expired. Please sign in again.");
    return;
  }

  // A session only works in its own portal (an admin token can't drive the household portal).
  if (portal && portalForRole(payload.role) !== portal) {
    sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
    return;
  }

  // Enforced here, not just in the browser: the API is the security boundary.
  if (!allowIncompleteAccount) {
    if (payload.ev === false) {
      sendError(res, 403, "EMAIL_NOT_VERIFIED", "Verify your email address to continue.");
      return;
    }
    if (payload.pwc === true) {
      sendError(res, 403, "PASSWORD_CHANGE_REQUIRED", "Change your temporary password to continue.");
      return;
    }
  }

  req.user = { id: payload.sub, role: payload.role, cityCorporation: payload.cityCorporation };
  next();
}

/**
 * Signed in, email verified, no pending forced password change, and (collectors and dealers)
 * approved by an admin unless the route is part of finishing the profile. Use for everything.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  authenticate(req, res, () => void approvalGate(req, res, next), false);
}

/**
 * Signed in, but the account may still be unverified or need a password
 * change. Only for the endpoints that let a user finish that setup
 * (me, verify-email, resend code, change password).
 */
export function requireSession(req: Request, res: Response, next: NextFunction): void {
  authenticate(req, res, next, true);
}

export function requireRole(...allowedRoles: Role[]) {
  return function (req: Request, res: Response, next: NextFunction): void {
    if (!req.user) {
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      sendError(res, 403, "FORBIDDEN", "You do not have permission to perform this action.");
      return;
    }
    next();
  };
}

/**
 * Government data is scoped by city corporation. An official without a valid
 * city would otherwise match every city, so fail closed instead.
 */
export function requireGovernmentCity(req: Request, res: Response, next: NextFunction): void {
  const city = req.user?.cityCorporation;
  if (req.user?.role === "GOVERNMENT" && city !== "DNCC" && city !== "DSCC") {
    sendError(res, 403, "NO_CITY_ASSIGNED", "This government account has no city corporation assigned. Ask an admin to fix it.");
    return;
  }
  next();
}
