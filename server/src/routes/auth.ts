import { randomBytes } from "node:crypto";
import { hashSync } from "bcrypt";
import { Router } from "express";
import { Prisma, type User } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { hashPassword, verifyPassword } from "../lib/passwords";
import {
  issueTokenPair,
  signAccessTokenFor,
  rotateRefreshToken,
  revokeRefreshToken,
  RefreshTokenError,
} from "../lib/authTokens";
import { calculateMembershipLevel, getMembershipBadge } from "../lib/rewards";
import {
  setAuthCookies,
  setAccessCookie,
  clearAuthCookies,
  OAUTH_STATE_COOKIE,
  cookieNames,
  loginPortal,
  portalForRole,
  requestPortal,
  type Portal,
} from "../lib/cookies";

const PUBLIC_PORTALS: readonly Portal[] = ["user", "collector"];
import { verifyAccessToken, verifyRefreshToken } from "../lib/jwt";
import { requireSession } from "../lib/rbac";
import { issueCode, consumeCode } from "../lib/oneTimeCodes";
import { requireHuman } from "../lib/botCheck";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendError } from "../lib/apiResponse";
import { authRateLimiter, accountRateLimiter, secureCookieOptions } from "../middleware/security";
import { env } from "../lib/env";
import { logger } from "../lib/logger";
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "./auth.schemas";
import { sendEmail, buildVerificationCodeEmail, buildPasswordResetCodeEmail } from "../lib/mailer";
import {
  buildGoogleAuthorizationUrl,
  exchangeGoogleCode,
  isGoogleOAuthConfigured,
} from "../lib/oauth/google";
import type { OAuthProfile } from "../lib/oauth/types";

export const authRouter = Router();

const FRONTEND_ORIGIN = env.CLIENT_ORIGIN[0];
const POST_LOGIN_REDIRECT_PATH = "/";
const OAUTH_STATE_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;

function loginErrorRedirect(reason: string): string {
  return `${FRONTEND_ORIGIN}/login?error=${encodeURIComponent(reason)}`;
}

function toPublicUser(user: User) {
  const lifetimePoints = Math.max(user.totalGreenPoints ?? 0, user.greenPointsBalance ?? 0);
  const computedMembershipLevel = calculateMembershipLevel(lifetimePoints);
  const computedMembershipBadge = getMembershipBadge(computedMembershipLevel);

  return {
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    accountType: user.accountType,
    isEmailVerified: user.isEmailVerified,
    hasPassword: Boolean(user.passwordHash),
    avatarUrl: user.avatarUrl,
    membershipLevel: computedMembershipLevel,
    membershipBadge: computedMembershipBadge,
    totalGreenPoints: user.totalGreenPoints,
    giftClaimed: user.giftClaimed,
    selectedGift: user.selectedGift,
    nextGiftEligibleDate: user.nextGiftEligibleDate,
    discountCouponClaimed: user.discountCouponClaimed,
    nextDiscountEligibleDate: user.nextDiscountEligibleDate,
    cityCorporation: user.cityCorporation,
    mustChangePassword: user.mustChangePassword,
    createdAt: user.createdAt,
  };
}

const EMAIL_VERIFICATION_CODE_TTL_MS = 30 * 60 * 1000;

/** Returns false when the resend cooldown blocked a new code. */
async function issueEmailVerificationCode(userId: string, email: string, fullName: string): Promise<boolean> {
  const code = await issueCode("email", userId, EMAIL_VERIFICATION_CODE_TTL_MS);
  if (!code) return false;

  const { subject, html, text } = buildVerificationCodeEmail(fullName, code);
  void sendEmail({ to: email, subject, html, text }).catch((err) => {
    logger.error({ err, userId }, "Failed to send email verification code");
  });
  return true;
}

// Compared against when the account doesn't exist, so "no such user" takes
// as long as "wrong password" and login can't be used to enumerate accounts.
const DUMMY_PASSWORD_HASH = hashSync(randomBytes(16).toString("hex"), 12);

authRouter.post(
  "/register",
  authRateLimiter,
  accountRateLimiter,
  requireHuman,
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const { email, phone, password, fullName, role, accountType, referralCode } = parsed.data;

    const passwordHash = await hashPassword(password);

    let referredById: string | undefined = undefined;
    if (referralCode) {
      const referrer = await prisma.user.findUnique({
        where: { referralCode },
      });
      if (!referrer) {
        sendError(res, 400, "INVALID_REFERRAL_CODE", "The referral code is invalid.");
        return;
      }
      referredById = referrer.id;
    }

    let user: User;
    try {
      user = await prisma.user.create({
        data: { 
          email, 
          phone, 
          passwordHash, 
          fullName, 
          role, 
          accountType,
          referredById,
          collectorProfile: role === "COLLECTOR" ? {
            create: {
              vehicleType: "BICYCLE_VAN",
              vehicleNumber: "",
              licenseNumber: "",
              serviceArea: "",
              verificationStatus: "PENDING",
            }
          } : undefined,

        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        sendError(
          res,
          409,
          "ACCOUNT_EXISTS",
          "An account with this email or phone number already exists.",
        );
        return;
      }
      throw err;
    }

    if (user.email) {
      await issueEmailVerificationCode(user.id, user.email, user.fullName);
    }

    const tokens = await issueTokenPair(user);
    setAuthCookies(res, tokens, loginPortal(req, user.role));
    sendData(res, 201, { user: toPublicUser(user) });
  }),
);

authRouter.post(
  "/verify-email",
  requireSession,
  authRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!dbUser) {
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }
    if (dbUser.isEmailVerified) {
      sendData(res, 200, { user: toPublicUser(dbUser) });
      return;
    }

    const parsed = verifyEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    if (!(await consumeCode("email", dbUser.id, parsed.data.code))) {
      sendError(res, 400, "INVALID_CODE", "That code is invalid or has expired. After 5 wrong tries, request a new code.");
      return;
    }

    const updatedUser = await prisma.user.update({
      where: { id: dbUser.id },
      data: { isEmailVerified: true, emailVerificationReminderSentAt: null },
    });
    // The old access token still says "unverified" — swap it now so the
    // user isn't blocked until the next refresh.
    setAccessCookie(res, signAccessTokenFor(updatedUser), requestPortal(req));

    sendData(res, 200, { user: toPublicUser(updatedUser) });
  }),
);

authRouter.post(
  "/resend-verification-email",
  requireSession,
  authRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const dbUser = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!dbUser) {
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }
    if (dbUser.isEmailVerified) {
      sendError(res, 400, "ALREADY_VERIFIED", "Your email is already verified.");
      return;
    }
    if (!dbUser.email) {
      sendError(res, 400, "NO_EMAIL", "There is no email address on this account.");
      return;
    }

    if (!(await issueEmailVerificationCode(dbUser.id, dbUser.email, dbUser.fullName))) {
      sendError(res, 429, "CODE_COOLDOWN", "A code was just sent. Please wait a minute before requesting another.");
      return;
    }
    sendData(res, 200, { success: true });
  }),
);

authRouter.post(
  "/login",
  authRateLimiter,
  accountRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const { identifier, password } = parsed.data;

    const user = await prisma.user.findFirst({
      where: { OR: [{ email: identifier }, { phone: identifier }] },
    });

    if (!user) {
      await verifyPassword(password, DUMMY_PASSWORD_HASH);
      sendError(res, 401, "INVALID_CREDENTIALS", "Incorrect email/phone or password.");
      return;
    }

    if (!user.passwordHash) {
      sendError(
        res,
        401,
        "OAUTH_ONLY_ACCOUNT",
        "This account uses social login. Continue with Google instead.",
      );
      return;
    }

    const passwordMatches = await verifyPassword(password, user.passwordHash);
    if (!passwordMatches) {
      sendError(res, 401, "INVALID_CREDENTIALS", "Incorrect email/phone or password.");
      return;
    }

    if (user.isBanned) {
      sendError(res, 403, "ACCOUNT_BANNED", "This account has been banned.");
      return;
    }

    const tokens = await issueTokenPair(user);
    setAuthCookies(res, tokens, loginPortal(req, user.role));
    sendData(res, 200, { user: toPublicUser(user) });
  }),
);

const PASSWORD_RESET_CODE_TTL_MS = 15 * 60 * 1000;

authRouter.post(
  "/forgot-password",
  authRateLimiter,
  accountRateLimiter,
  requireHuman,
  asyncHandler(async (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const dbUser = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    // Government accounts are provisioned by an admin and have no
    // self-service password recovery by design — if they forget it, an
    // admin deletes and recreates the account. Silently skip sending a
    // code (same generic response either way, so this isn't observable).
    const code =
      dbUser && dbUser.role !== "GOVERNMENT" && !dbUser.isBanned
        ? await issueCode("reset", dbUser.id, PASSWORD_RESET_CODE_TTL_MS)
        : null;
    if (dbUser && code) {
      const { subject, html, text } = buildPasswordResetCodeEmail(dbUser.fullName, code);
      void sendEmail({ to: dbUser.email, subject, html, text }).catch((err) => {
        logger.error({ err, userId: dbUser.id }, "Failed to send password reset code");
      });
    }

    // Always respond the same way whether or not the email matched an
    // account — otherwise this endpoint becomes an email-enumeration oracle.
    sendData(res, 200, { success: true });
  }),
);

authRouter.post(
  "/reset-password",
  authRateLimiter,
  accountRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const { email, code, newPassword } = parsed.data;

    const dbUser = await prisma.user.findUnique({ where: { email } });
    if (!dbUser || !(await consumeCode("reset", dbUser.id, code))) {
      sendError(res, 400, "INVALID_CODE", "That code is invalid or has expired. After 5 wrong tries, request a new code.");
      return;
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction([
      // Resetting a password is a "this account may have been at risk"
      // signal — sign every other session out rather than leaving old
      // refresh tokens usable.
      prisma.refreshToken.updateMany({
        where: { userId: dbUser.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: dbUser.id },
        data: { passwordHash },
      }),
    ]);

    sendData(res, 200, { success: true });
  }),
);

authRouter.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const portal = requestPortal(req);
    const rawToken = req.cookies?.[cookieNames(portal).refresh];
    if (!rawToken) {
      sendError(res, 401, "MISSING_REFRESH_TOKEN", "No active session.");
      return;
    }

    try {
      const tokens = await rotateRefreshToken(rawToken);
      setAuthCookies(res, tokens, portal);
      sendData(res, 200, { success: true });
    } catch (err) {
      clearAuthCookies(res, portal);
      if (err instanceof RefreshTokenError) {
        sendError(res, 401, "INVALID_REFRESH_TOKEN", err.message);
        return;
      }
      throw err;
    }
  }),
);

authRouter.post(
  "/logout",
  requireCsrf,
  asyncHandler(async (req, res) => {
    const portal = requestPortal(req);
    const rawToken = req.cookies?.[cookieNames(portal).refresh];
    if (rawToken) {
      await revokeRefreshToken(rawToken);
    }
    clearAuthCookies(res, portal);
    sendData(res, 200, { success: true });
  }),
);

authRouter.get(
  "/me",
  requireSession,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user || user.isBanned) {
      clearAuthCookies(res, requestPortal(req));
      sendError(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
      return;
    }
    sendData(res, 200, { user: toPublicUser(user) });
  }),
);

/**
 * Which public-facing portal (household / collector) this browser is signed
 * in to, so the public site can show a "Dashboard" link. Staff portals
 * (admin, government) are deliberately never reported here. Only reads this
 * browser's own cookies; returns names, never tokens.
 */
authRouter.get(
  "/sessions",
  asyncHandler(async (req, res) => {
    const found: { portal: Portal; userId: string }[] = [];
    for (const portal of PUBLIC_PORTALS) {
      const names = cookieNames(portal);
      const access = req.cookies?.[names.access];
      const refresh = req.cookies?.[names.refresh];
      let userId: string | null = null;
      try {
        if (access) userId = verifyAccessToken(access).sub;
      } catch {
        // expired access token: fall back to the refresh token below
      }
      if (!userId && refresh) {
        try {
          userId = verifyRefreshToken(refresh).sub;
        } catch {
          // expired too: not signed in to this portal
        }
      }
      if (userId) found.push({ portal, userId });
    }

    const users = found.length
      ? await prisma.user.findMany({
          where: { id: { in: found.map((f) => f.userId) }, isBanned: false },
          select: { id: true, fullName: true, role: true, avatarUrl: true },
        })
      : [];
    const sessions = found.flatMap(({ portal, userId }) => {
      const u = users.find((x) => x.id === userId);
      return u && portalForRole(u.role) === portal ? [{ portal, fullName: u.fullName, role: u.role, avatarUrl: u.avatarUrl }] : [];
    });
    sendData(res, 200, { sessions });
  }),
);

async function findOrCreateOAuthUser(
  provider: "GOOGLE",
  profile: OAuthProfile,
  roleChoice?: string
): Promise<{ user: User } | { error: string }> {
  const existingAccount = await prisma.oAuthAccount.findUnique({
    where: {
      provider_providerAccountId: { provider, providerAccountId: profile.providerAccountId },
    },
    include: { user: true },
  });
  if (existingAccount) {
    if (!existingAccount.user.avatarUrl && profile.avatarUrl) {
      const updatedUser = await prisma.user.update({
        where: { id: existingAccount.userId },
        data: { avatarUrl: profile.avatarUrl },
      });
      return { user: updatedUser };
    }
    return { user: existingAccount.user };
  }

  if (!profile.email || !profile.emailVerified) {
    return { error: "oauth_email_required" };
  }

  const existingUserByEmail = await prisma.user.findUnique({ where: { email: profile.email } });
  if (existingUserByEmail) {
    // Don't silently attach this Google identity to an account whose email
    // was never confirmed as belonging to whoever controls it (e.g. it was
    // just set via account settings) — that would hand a same-named
    // pre-existing account to whoever actually owns the address.
    if (!existingUserByEmail.isEmailVerified) {
      return { error: "oauth_email_unverified" };
    }

    await prisma.oAuthAccount.create({
      data: {
        provider,
        providerAccountId: profile.providerAccountId,
        userId: existingUserByEmail.id,
      },
    });

    if (!existingUserByEmail.avatarUrl && profile.avatarUrl) {
      const updatedUser = await prisma.user.update({
        where: { id: existingUserByEmail.id },
        data: { avatarUrl: profile.avatarUrl },
      });
      return { user: updatedUser };
    }

    return { user: existingUserByEmail };
  }

  if (!roleChoice) {
    return { error: "oauth_account_not_found" };
  }

  let role: "USER" | "COLLECTOR" = "USER";
  let accountType: "HOUSEHOLD" | null = "HOUSEHOLD";

  if (roleChoice === "COLLECTOR") {
    role = "COLLECTOR";
    accountType = null;
  }

  const user = await prisma.user.create({
    data: {
      email: profile.email,
      fullName: profile.fullName,
      passwordHash: null,
      role,
      accountType,
      avatarUrl: profile.avatarUrl,
      isEmailVerified: true, // provider already verified this email address
      oauthAccounts: {
        create: { provider, providerAccountId: profile.providerAccountId },
      },
      collectorProfile: role === "COLLECTOR" ? {
        create: {
          vehicleType: "BICYCLE_VAN",
          serviceArea: "Dhaka",
          verificationStatus: "PENDING",
        }
      } : undefined,

    },
  });
  return { user };
}

async function completeOAuthLogin(
  provider: "GOOGLE",
  profile: OAuthProfile,
  roleChoice?: string
): Promise<{ redirectUrl: string; tokens?: Awaited<ReturnType<typeof issueTokenPair>>; role?: User["role"] }> {
  try {
    const result = await findOrCreateOAuthUser(provider, profile, roleChoice);
    if ("error" in result) {
      return { redirectUrl: loginErrorRedirect(result.error) };
    }
    if (result.user.isBanned) {
      return { redirectUrl: loginErrorRedirect("account_banned") };
    }
    const tokens = await issueTokenPair(result.user);
    const home = result.user.role === "COLLECTOR" ? "/collector" : POST_LOGIN_REDIRECT_PATH;
    return { redirectUrl: `${FRONTEND_ORIGIN}${home}`, tokens, role: result.user.role };
  } catch (err) {
    logger.error({ err, provider }, "OAuth login failed unexpectedly");
    return { redirectUrl: loginErrorRedirect("oauth_failed") };
  }
}

authRouter.get("/google", authRateLimiter, (req, res) => {
  const { roleChoice } = req.query;
  if (!isGoogleOAuthConfigured()) {
    sendError(res, 503, "OAUTH_NOT_CONFIGURED", "Google sign-in is not available right now.");
    return;
  }
  const state = randomBytes(16).toString("hex");
  res.cookie(OAUTH_STATE_COOKIE, state, {
    ...secureCookieOptions,
    maxAge: OAUTH_STATE_COOKIE_MAX_AGE_MS,
  });
  if (roleChoice && typeof roleChoice === "string") {
    res.cookie("oauth_role_choice", roleChoice, {
      ...secureCookieOptions,
      maxAge: 10 * 60 * 1000,
    });
  }
  res.redirect(buildGoogleAuthorizationUrl(state));
});

authRouter.get(
  "/google/callback",
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const { code, state, error } = req.query;
    const expectedState = req.cookies?.[OAUTH_STATE_COOKIE];
    res.clearCookie(OAUTH_STATE_COOKIE, secureCookieOptions);

    if (error) {
      res.redirect(loginErrorRedirect("oauth_denied"));
      return;
    }
    if (!expectedState || state !== expectedState || typeof code !== "string") {
      res.redirect(loginErrorRedirect("oauth_state_mismatch"));
      return;
    }

    const roleChoice = req.cookies?.["oauth_role_choice"];
    res.clearCookie("oauth_role_choice", secureCookieOptions);

    let profile: OAuthProfile;
    try {
      profile = await exchangeGoogleCode(code);
    } catch {
      res.redirect(loginErrorRedirect("oauth_exchange_failed"));
      return;
    }

    const { redirectUrl, tokens, role } = await completeOAuthLogin("GOOGLE", profile, roleChoice);
    // Google sign-in is web-only, so it always lands in the role's own portal session.
    if (tokens && role) setAuthCookies(res, tokens, portalForRole(role));
    res.redirect(redirectUrl);
  }),
);

