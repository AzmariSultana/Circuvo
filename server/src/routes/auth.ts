import { randomBytes, timingSafeEqual } from "node:crypto";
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
  requiresEmailVerification,
  RefreshTokenError,
} from "../lib/authTokens";
import { calculateMembershipLevel, getMembershipBadge } from "../lib/rewards";
import {
  setAuthCookies,
  setAccessCookie,
  clearAuthCookies,
  recordKnownDeviceCookie,
  OAUTH_STATE_COOKIE,
  OAUTH_CODE_VERIFIER_COOKIE,
  cookieNames,
  loginPortal,
  wrongSignInPortal,
  portalForRole,
  requestPortal,
  type Portal,
} from "../lib/cookies";
import {
  buildPhoneLookupVariants,
  computeNextPinFailureState,
  isPinLocked,
  normalizeBdPhone,
  normalizeDigits,
  normalizePin,
} from "../lib/pinAuth";
import { isAuthorizedAdminAccount } from "../lib/adminEmail";
import { createNotification } from "../lib/notifications";
import { normalizeLocale } from "../lib/serverI18n";

const PUBLIC_PORTALS: readonly Portal[] = ["user", "collector", "dealer"];
import { verifyAccessToken, verifyRefreshToken } from "../lib/jwt";
import { requireSession } from "../lib/rbac";
import { issueCode, consumeCode } from "../lib/oneTimeCodes";
import { issueEmailVerificationCode } from "../lib/emailVerification";
import { requireHuman } from "../lib/botCheck";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendError } from "../lib/apiResponse";
import { sendValidationError } from "../lib/validationError";
import { authRateLimiter, accountRateLimiter, accountDailyRateLimiter, secureCookieOptions } from "../middleware/security";
import { env } from "../lib/env";
import { logger } from "../lib/logger";
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  TERMS_VERSION,
} from "./auth.schemas";
import { sendEmail, buildPasswordResetCodeEmail } from "../lib/mailer";
import {
  buildGoogleAuthorizationUrl,
  exchangeGoogleCode,
  generatePkcePair,
  isGoogleOAuthConfigured,
} from "../lib/oauth/google";
import type { OAuthProfile } from "../lib/oauth/types";

export const authRouter = Router();

const FRONTEND_ORIGIN = env.CLIENT_ORIGIN[0];
const POST_LOGIN_REDIRECT_PATH = "/";
const OAUTH_STATE_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;
const OAUTH_LOCALE_COOKIE = "oauth_locale";
const OAUTH_ALLOWED_ROLES = new Set(["USER", "COLLECTOR", "DEALER"]);

function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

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
    requiresEmailVerification: requiresEmailVerification(user),
    hasPin: Boolean(user.pinHash),
    hasPassword: Boolean(user.passwordHash),
    preferredLocale: normalizeLocale(user.preferredLocale),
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

// Compared against when the account doesn't exist, so "no such user" takes
// as long as "wrong password" and login can't be used to enumerate accounts.
const DUMMY_PASSWORD_HASH = hashSync(randomBytes(16).toString("hex"), 12);

authRouter.post(
  "/register",
  authRateLimiter,
  accountRateLimiter,
  accountDailyRateLimiter,
  requireHuman,
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const {
      email,
      phone,
      pin,
      password,
      fullName,
      role,
      accountType,
      businessName,
      businessType,
      referralCode,
      preferredLocale,
    } = parsed.data;

    const normalizedPhone = phone
      ? (normalizeBdPhone(phone) ?? normalizeDigits(phone).replace(/[\s()-]/g, "").trim())
      : null;

    const [pinHash, passwordHash] = await Promise.all([
      pin ? hashPassword(normalizePin(pin)) : Promise.resolve(null),
      password ? hashPassword(password) : Promise.resolve(null),
    ]);

    // Referrals are a household programme: only a new household can use a code, and only a
    // household's code counts. A code sent with a collector or dealer signup is ignored.
    let referredById: string | undefined = undefined;
    if (referralCode && role === "USER") {
      const referrer = await prisma.user.findUnique({
        where: { referralCode },
        select: { id: true, role: true, isBanned: true },
      });
      if (!referrer || referrer.role !== "USER" || referrer.isBanned) {
        sendError(res, 400, "INVALID_REFERRAL_CODE", "The referral code is invalid.");
        return;
      }
      referredById = referrer.id;
    }

    let user: User;
    try {
      user = await prisma.user.create({
        data: {
          termsAcceptedAt: new Date(),
          termsVersion: TERMS_VERSION,
          email: email ?? null,
          phone: normalizedPhone,
          pinHash,
          passwordHash,
          fullName,
          role,
          accountType,
          preferredLocale: normalizeLocale(preferredLocale),
          referredById,
          collectorProfile:
            role === "COLLECTOR"
              ? {
                  create: {
                    vehicleType: "BICYCLE_VAN",
                    vehicleNumber: "",
                    licenseNumber: "",
                    serviceArea: "",
                    verificationStatus: "PENDING",
                  },
                }
              : undefined,
          dealerProfile:
            role === "DEALER"
              ? {
                  create: {
                    businessName: businessName || fullName,
                    businessType: businessType || "SCRAP_DEALER",
                    serviceArea: "Dhaka",
                    acceptedCategories: ["PLASTIC", "PAPER", "METAL", "GLASS", "ELECTRONIC"],
                    buyingRates: {
                      PLASTIC: 30,
                      PAPER: 18,
                      METAL: 55,
                      GLASS: 8,
                      ELECTRONIC: 110,
                    },
                    verificationStatus: "PENDING",
                  },
                }
              : undefined,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        // A number the call center served by phone has an account with no way to sign in yet. Without a
        // code sent to that phone we can't prove the person signing up owns it, so support activates it.
        const phoneOnly = normalizedPhone
          ? await prisma.user.findFirst({
              where: { phone: { in: buildPhoneLookupVariants(normalizedPhone) }, role: "USER", passwordHash: null, pinHash: null, email: null },
              select: { id: true },
            })
          : null;
        if (phoneOnly) {
          sendError(res, 409, "PHONE_ORDER_ACCOUNT", "This number already has phone orders with Circuvo. Please call our support line to get app access.");
          return;
        }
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

    if (user.email && requiresEmailVerification(user)) {
      await issueEmailVerificationCode(
        user.id,
        user.email,
        user.fullName,
        normalizeLocale(user.preferredLocale),
      );
    }

    const tokens = await issueTokenPair(user);
    setAuthCookies(res, tokens, loginPortal(req, user.role));
    recordKnownDeviceCookie(req, res, user.id);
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
    if (!dbUser.email) {
      sendError(res, 400, "NO_EMAIL", "There is no email address on this account.");
      return;
    }

    const parsed = verifyEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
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
    // Swap the access cookie immediately so updated email verification claims take effect.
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

    const sent = await issueEmailVerificationCode(
      dbUser.id,
      dbUser.email,
      dbUser.fullName,
      normalizeLocale(dbUser.preferredLocale),
    );
    if (!sent) {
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
  accountDailyRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { identifier, pin, password } = parsed.data;
    const isPinAttempt = typeof pin === "string" && pin.length > 0;
    const secretToVerify = isPinAttempt ? normalizePin(pin) : (password ?? "");

    const phoneVariants = buildPhoneLookupVariants(identifier);
    const orConditions: Prisma.UserWhereInput[] = [{ email: identifier }];
    if (phoneVariants.length > 0) {
      orConditions.push({ phone: { in: phoneVariants } });
    }

    let user = await prisma.user.findFirst({
      where: { OR: orConditions },
    });

    if (!user) {
      await verifyPassword(secretToVerify, DUMMY_PASSWORD_HASH);
      sendError(
        res,
        401,
        "INVALID_CREDENTIALS",
        isPinAttempt ? "Incorrect phone/email or PIN." : "Incorrect email/phone or password.",
      );
      return;
    }

    if (isPinAttempt) {
      if (!user.pinHash) {
        await verifyPassword(secretToVerify, DUMMY_PASSWORD_HASH);
        sendError(res, 401, "INVALID_CREDENTIALS", "Incorrect phone/email or PIN.");
        return;
      }

      const lockStatus = isPinLocked(user.pinLockedUntil);
      if (lockStatus.locked) {
        sendError(
          res,
          429,
          "PIN_LOCKED",
          `Too many wrong PIN attempts. Please try again in ${lockStatus.retryAfterMinutes} minute(s).`,
          { retryAfterMinutes: lockStatus.retryAfterMinutes },
        );
        return;
      }

      const pinMatches = await verifyPassword(secretToVerify, user.pinHash);
      if (!pinMatches) {
        const nextState = computeNextPinFailureState(user.failedPinAttempts);
        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedPinAttempts: nextState.failedPinAttempts,
            pinLockedUntil: nextState.pinLockedUntil,
          },
        });
        if (nextState.justLocked) {
          sendError(
            res,
            429,
            "PIN_LOCKED",
            `Too many wrong PIN attempts. Please try again in ${nextState.lockMinutes} minute(s).`,
            { retryAfterMinutes: nextState.lockMinutes },
          );
          return;
        }
        sendError(res, 401, "INVALID_CREDENTIALS", "Incorrect phone/email or PIN.", {
          remainingAttempts: nextState.remainingAttempts,
        });
        return;
      }

      if (user.isBanned) {
        sendError(res, 403, "ACCOUNT_BANNED", "This account has been banned.");
        return;
      }

      if (user.failedPinAttempts > 0 || user.pinLockedUntil !== null) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { failedPinAttempts: 0, pinLockedUntil: null },
        });
      }
    } else {
      if (!user.passwordHash) {
        await verifyPassword(secretToVerify, DUMMY_PASSWORD_HASH);
        if (!user.pinHash) {
          // Phone-order household (made by the call center): no password, PIN, email or Google link yet.
          if (user.role === "USER" && !user.email) {
            sendError(res, 401, "PHONE_ORDER_ACCOUNT", "This number already has phone orders with Circuvo. Please call our support line to get app access.");
            return;
          }
          sendError(
            res,
            401,
            "OAUTH_ONLY_ACCOUNT",
            "This account uses social login. Continue with Google instead.",
          );
          return;
        }
        sendError(res, 401, "INVALID_CREDENTIALS", "Incorrect email/phone or password.");
        return;
      }

      const passwordMatches = await verifyPassword(secretToVerify, user.passwordHash);
      if (!passwordMatches) {
        sendError(res, 401, "INVALID_CREDENTIALS", "Incorrect email/phone or password.");
        return;
      }

      if (user.isBanned) {
        sendError(res, 403, "ACCOUNT_BANNED", "This account has been banned.");
        return;
      }
    }

    // Wrong sign-in page (staff on the main login, anyone else on a staff page): answer exactly
    // like a wrong password, so the main login never hints that staff pages exist.
    if (wrongSignInPortal(req, user.role) || !isAuthorizedAdminAccount(user)) {
      sendError(res, 401, "INVALID_CREDENTIALS", "Incorrect email/phone or password.");
      return;
    }

    const tokens = await issueTokenPair(user);
    setAuthCookies(res, tokens, loginPortal(req, user.role));

    const knownBefore = recordKnownDeviceCookie(req, res, user.id);
    if (!knownBefore) {
      void createNotification({
        userId: user.id,
        type: "SECURITY_ALERT",
        userRole: user.role,
        template: { kind: "SECURITY_NEW_DEVICE_LOGIN" },
      });
    }

    sendData(res, 200, { user: toPublicUser(user) });
  }),
);

const PASSWORD_RESET_CODE_TTL_MS = 15 * 60 * 1000;

authRouter.post(
  "/forgot-password",
  authRateLimiter,
  accountRateLimiter,
  accountDailyRateLimiter,
  requireHuman,
  asyncHandler(async (req, res) => {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const dbUser = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    // Government accounts have no self-service password recovery by design.
    const code =
      dbUser && dbUser.email && dbUser.role !== "GOVERNMENT" && !dbUser.isBanned
        ? await issueCode("reset", dbUser.id, PASSWORD_RESET_CODE_TTL_MS)
        : null;
    if (dbUser && dbUser.email && code) {
      const { subject, html, text } = buildPasswordResetCodeEmail(
        dbUser.fullName,
        code,
        normalizeLocale(dbUser.preferredLocale),
      );
      void sendEmail({ to: dbUser.email, subject, html, text }).catch((err) => {
        logger.error({ err, userId: dbUser.id }, "Failed to send password reset code");
      });
    }

    // Always respond identically to avoid leaking which emails exist.
    sendData(res, 200, { success: true });
  }),
);

authRouter.post(
  "/reset-password",
  authRateLimiter,
  accountRateLimiter,
  accountDailyRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { email, code, newPassword, newPin } = parsed.data;

    const dbUser = await prisma.user.findUnique({ where: { email } });
    if (!dbUser || !(await consumeCode("reset", dbUser.id, code))) {
      sendError(res, 400, "INVALID_CODE", "That code is invalid or has expired. After 5 wrong tries, request a new code.");
      return;
    }

    if (newPin && dbUser.role !== "USER") {
      sendError(
        res,
        400,
        "PIN_NOT_SUPPORTED_FOR_ROLE",
        "4-digit PIN is only supported for household accounts.",
      );
      return;
    }

    if (newPin) {
      const pinHash = await hashPassword(normalizePin(newPin));
      await prisma.$transaction([
        prisma.refreshToken.updateMany({
          where: { userId: dbUser.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
        prisma.user.update({
          where: { id: dbUser.id },
          data: {
            pinHash,
            failedPinAttempts: 0,
            pinLockedUntil: null,
          },
        }),
      ]);

      void createNotification({
        userId: dbUser.id,
        type: "SECURITY_ALERT",
        userRole: dbUser.role,
        template: { kind: "SECURITY_PIN_CHANGED" },
      });
    } else if (newPassword) {
      const passwordHash = await hashPassword(newPassword);
      await prisma.$transaction([
        prisma.refreshToken.updateMany({
          where: { userId: dbUser.id, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
        prisma.user.update({
          where: { id: dbUser.id },
          data: { passwordHash },
        }),
      ]);

      void createNotification({
        userId: dbUser.id,
        type: "SECURITY_ALERT",
        userRole: dbUser.role,
        template: { kind: "SECURITY_PASSWORD_CHANGED" },
      });
    }

    sendData(res, 200, { success: true });
  }),
);

authRouter.post(
  "/refresh",
  requireCsrf,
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

/** Revokes every active refresh token for the signed-in user across all devices/portals. */
authRouter.post(
  "/logout-all",
  requireSession,
  requireCsrf,
  asyncHandler(async (req, res) => {
    await prisma.refreshToken.updateMany({
      where: { userId: req.user!.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    clearAuthCookies(res, requestPortal(req));
    sendData(res, 200, { success: true });
  }),
);

authRouter.get(
  "/me",
  requireSession,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user || user.isBanned || !isAuthorizedAdminAccount(user)) {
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
  roleChoice?: string,
  localeChoice?: string,
): Promise<{ user: User; isNewUser: boolean } | { error: string }> {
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
      return { user: updatedUser, isNewUser: false };
    }
    return { user: existingAccount.user, isNewUser: false };
  }

  if (!profile.email || !profile.emailVerified) {
    return { error: "oauth_email_required" };
  }

  const existingUserByEmail = await prisma.user.findUnique({ where: { email: profile.email } });
  if (existingUserByEmail) {
    // Reject banned or staff accounts before mutating/linking OAuth identities.
    if (existingUserByEmail.isBanned) {
      return { error: "account_banned" };
    }
    if (existingUserByEmail.role === "ADMIN" || existingUserByEmail.role === "GOVERNMENT") {
      return { error: "oauth_failed" };
    }
    // Only link Google identity if the address on record was already verified.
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
      return { user: updatedUser, isNewUser: false };
    }

    return { user: existingUserByEmail, isNewUser: false };
  }

  if (!roleChoice) {
    return { error: "oauth_account_not_found" };
  }

  let role: "USER" | "COLLECTOR" | "DEALER" = "USER";
  let accountType: "HOUSEHOLD" | null = "HOUSEHOLD";

  if (roleChoice === "COLLECTOR") {
    role = "COLLECTOR";
    accountType = null;
  } else if (roleChoice === "DEALER") {
    role = "DEALER";
    accountType = null;
  }

  const user = await prisma.user.create({
    data: {
      termsAcceptedAt: new Date(),
      termsVersion: TERMS_VERSION,
      email: profile.email,
      fullName: profile.fullName,
      passwordHash: null,
      pinHash: null,
      role,
      accountType,
      preferredLocale: normalizeLocale(localeChoice),
      avatarUrl: profile.avatarUrl,
      isEmailVerified: true, // provider already verified this email address
      oauthAccounts: {
        create: { provider, providerAccountId: profile.providerAccountId },
      },
      collectorProfile:
        role === "COLLECTOR"
          ? {
              create: {
                vehicleType: "BICYCLE_VAN",
                serviceArea: "Dhaka",
                verificationStatus: "PENDING",
              },
            }
          : undefined,
      dealerProfile:
        role === "DEALER"
          ? {
              create: {
                businessName: profile.fullName,
                businessType: "SCRAP_DEALER",
                serviceArea: "Dhaka",
                acceptedCategories: ["PLASTIC", "PAPER", "METAL", "GLASS", "ELECTRONIC"],
                buyingRates: {
                  PLASTIC: 30,
                  PAPER: 18,
                  METAL: 55,
                  GLASS: 8,
                  ELECTRONIC: 110,
                },
                verificationStatus: "PENDING",
              },
            }
          : undefined,
    },
  });
  return { user, isNewUser: true };
}

async function completeOAuthLogin(
  provider: "GOOGLE",
  profile: OAuthProfile,
  roleChoice?: string,
  localeChoice?: string,
): Promise<{
  redirectUrl: string;
  tokens?: Awaited<ReturnType<typeof issueTokenPair>>;
  user?: User;
  isNewUser?: boolean;
}> {
  try {
    const result = await findOrCreateOAuthUser(provider, profile, roleChoice, localeChoice);
    if ("error" in result) {
      return { redirectUrl: loginErrorRedirect(result.error) };
    }
    if (result.user.isBanned) {
      return { redirectUrl: loginErrorRedirect("account_banned") };
    }
    // Admins and government officers sign in only on their own page, never through Google.
    if (result.user.role === "ADMIN" || result.user.role === "GOVERNMENT") {
      return { redirectUrl: loginErrorRedirect("oauth_failed") };
    }
    const tokens = await issueTokenPair(result.user);
    const home =
      result.user.role === "COLLECTOR"
        ? "/collector"
        : result.user.role === "DEALER"
          ? "/dealer"
          : POST_LOGIN_REDIRECT_PATH;
    return {
      redirectUrl: `${FRONTEND_ORIGIN}${home}`,
      tokens,
      user: result.user,
      isNewUser: result.isNewUser,
    };
  } catch (err) {
    logger.error({ err, provider }, "OAuth login failed unexpectedly");
    return { redirectUrl: loginErrorRedirect("oauth_failed") };
  }
}

authRouter.get("/google", authRateLimiter, (req, res) => {
  const { roleChoice, locale } = req.query;
  if (!isGoogleOAuthConfigured()) {
    sendError(res, 503, "OAUTH_NOT_CONFIGURED", "Google sign-in is not available right now.");
    return;
  }
  const state = randomBytes(16).toString("hex");
  const { codeVerifier, codeChallenge } = generatePkcePair();
  res.cookie(OAUTH_STATE_COOKIE, state, {
    ...secureCookieOptions,
    maxAge: OAUTH_STATE_COOKIE_MAX_AGE_MS,
  });
  res.cookie(OAUTH_CODE_VERIFIER_COOKIE, codeVerifier, {
    ...secureCookieOptions,
    maxAge: OAUTH_STATE_COOKIE_MAX_AGE_MS,
  });
  if (typeof roleChoice === "string" && OAUTH_ALLOWED_ROLES.has(roleChoice)) {
    res.cookie("oauth_role_choice", roleChoice, {
      ...secureCookieOptions,
      maxAge: OAUTH_STATE_COOKIE_MAX_AGE_MS,
    });
  }
  if (locale === "bn" || locale === "en") {
    res.cookie(OAUTH_LOCALE_COOKIE, locale, {
      ...secureCookieOptions,
      maxAge: OAUTH_STATE_COOKIE_MAX_AGE_MS,
    });
  }
  res.redirect(buildGoogleAuthorizationUrl(state, codeChallenge));
});

authRouter.get(
  "/google/callback",
  authRateLimiter,
  asyncHandler(async (req, res) => {
    const { code, state, error } = req.query;
    const expectedState = req.cookies?.[OAUTH_STATE_COOKIE];
    const codeVerifier = req.cookies?.[OAUTH_CODE_VERIFIER_COOKIE];
    res.clearCookie(OAUTH_STATE_COOKIE, secureCookieOptions);
    res.clearCookie(OAUTH_CODE_VERIFIER_COOKIE, secureCookieOptions);

    if (error) {
      res.redirect(loginErrorRedirect("oauth_denied"));
      return;
    }
    if (
      typeof expectedState !== "string" ||
      typeof state !== "string" ||
      !constantTimeEqual(state, expectedState) ||
      typeof codeVerifier !== "string" ||
      codeVerifier.length === 0 ||
      typeof code !== "string"
    ) {
      res.redirect(loginErrorRedirect("oauth_state_mismatch"));
      return;
    }

    const roleChoice = req.cookies?.["oauth_role_choice"];
    const localeChoice = req.cookies?.[OAUTH_LOCALE_COOKIE];
    res.clearCookie("oauth_role_choice", secureCookieOptions);
    res.clearCookie(OAUTH_LOCALE_COOKIE, secureCookieOptions);

    let profile: OAuthProfile;
    try {
      profile = await exchangeGoogleCode(code, codeVerifier);
    } catch {
      res.redirect(loginErrorRedirect("oauth_exchange_failed"));
      return;
    }

    const { redirectUrl, tokens, user, isNewUser } = await completeOAuthLogin(
      "GOOGLE",
      profile,
      roleChoice,
      localeChoice,
    );
    if (tokens && user) {
      setAuthCookies(res, tokens, portalForRole(user.role));
      const knownBefore = recordKnownDeviceCookie(req, res, user.id);
      if (!isNewUser && !knownBefore) {
        void createNotification({
          userId: user.id,
          type: "SECURITY_ALERT",
          userRole: user.role,
          template: { kind: "SECURITY_NEW_DEVICE_LOGIN" },
        });
      }
    }
    res.redirect(redirectUrl);
  }),
);

