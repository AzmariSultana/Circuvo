"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
const node_crypto_1 = require("node:crypto");
const express_1 = require("express");
const client_1 = require("@prisma/client");
const prisma_1 = require("../lib/prisma");
const passwords_1 = require("../lib/passwords");
const hash_1 = require("../lib/hash");
const authTokens_1 = require("../lib/authTokens");
const rewards_1 = require("../lib/rewards");
const cookies_1 = require("../lib/cookies");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const asyncHandler_1 = require("../lib/asyncHandler");
const apiResponse_1 = require("../lib/apiResponse");
const security_1 = require("../middleware/security");
const env_1 = require("../lib/env");
const logger_1 = require("../lib/logger");
const auth_schemas_1 = require("./auth.schemas");
const mailer_1 = require("../lib/mailer");
const google_1 = require("../lib/oauth/google");
exports.authRouter = (0, express_1.Router)();
const FRONTEND_ORIGIN = env_1.env.CLIENT_ORIGIN[0];
const POST_LOGIN_REDIRECT_PATH = "/";
const OAUTH_STATE_COOKIE_MAX_AGE_MS = 10 * 60 * 1000;
function loginErrorRedirect(reason) {
    return `${FRONTEND_ORIGIN}/login?error=${encodeURIComponent(reason)}`;
}
function toPublicUser(user) {
    const lifetimePoints = Math.max(user.totalGreenPoints ?? 0, user.greenPointsBalance ?? 0);
    const computedMembershipLevel = (0, rewards_1.calculateMembershipLevel)(lifetimePoints);
    const computedMembershipBadge = (0, rewards_1.getMembershipBadge)(computedMembershipLevel);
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
        createdAt: user.createdAt,
    };
}
const EMAIL_VERIFICATION_CODE_TTL_MS = 30 * 60 * 1000;
async function issueEmailVerificationCode(userId, email, fullName) {
    const code = (0, node_crypto_1.randomInt)(0, 1000000).toString().padStart(6, "0");
    await prisma_1.prisma.emailVerificationCode.create({
        data: {
            userId,
            code: (0, hash_1.sha256Hex)(code),
            expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_CODE_TTL_MS),
        },
    });
    const { subject, html, text } = (0, mailer_1.buildVerificationCodeEmail)(fullName, code);
    void (0, mailer_1.sendEmail)({ to: email, subject, html, text }).catch((err) => {
        logger_1.logger.error({ err, userId }, "Failed to send email verification code");
    });
}
exports.authRouter.post("/register", security_1.authRateLimiter, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = auth_schemas_1.registerSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { email, phone, password, fullName, role, accountType, referralCode } = parsed.data;
    const passwordHash = await (0, passwords_1.hashPassword)(password);
    let referredById = undefined;
    if (referralCode) {
        const referrer = await prisma_1.prisma.user.findUnique({
            where: { referralCode },
        });
        if (!referrer) {
            (0, apiResponse_1.sendError)(res, 400, "INVALID_REFERRAL_CODE", "The referral code is invalid.");
            return;
        }
        referredById = referrer.id;
    }
    let user;
    try {
        user = await prisma_1.prisma.user.create({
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
    }
    catch (err) {
        if (err instanceof client_1.Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
            (0, apiResponse_1.sendError)(res, 409, "ACCOUNT_EXISTS", "An account with this email or phone number already exists.");
            return;
        }
        throw err;
    }
    if (user.email) {
        await issueEmailVerificationCode(user.id, user.email, user.fullName);
    }
    const tokens = await (0, authTokens_1.issueTokenPair)(user);
    (0, cookies_1.setAuthCookies)(res, tokens);
    (0, apiResponse_1.sendData)(res, 201, { user: toPublicUser(user) });
}));
exports.authRouter.post("/verify-email", rbac_1.requireAuth, security_1.authRateLimiter, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const dbUser = await prisma_1.prisma.user.findUnique({ where: { id: req.user.id } });
    if (!dbUser) {
        (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
        return;
    }
    if (dbUser.isEmailVerified) {
        (0, apiResponse_1.sendData)(res, 200, { user: toPublicUser(dbUser) });
        return;
    }
    const parsed = auth_schemas_1.verifyEmailSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const matchingCode = await prisma_1.prisma.emailVerificationCode.findFirst({
        where: {
            userId: dbUser.id,
            code: (0, hash_1.sha256Hex)(parsed.data.code),
            consumedAt: null,
            expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
    });
    if (!matchingCode) {
        (0, apiResponse_1.sendError)(res, 400, "INVALID_CODE", "That code is invalid or has expired.");
        return;
    }
    const [, updatedUser] = await prisma_1.prisma.$transaction([
        prisma_1.prisma.emailVerificationCode.update({
            where: { id: matchingCode.id },
            data: { consumedAt: new Date() },
        }),
        prisma_1.prisma.user.update({
            where: { id: dbUser.id },
            data: { isEmailVerified: true, emailVerificationReminderSentAt: null },
        }),
    ]);
    (0, apiResponse_1.sendData)(res, 200, { user: toPublicUser(updatedUser) });
}));
exports.authRouter.post("/resend-verification-email", rbac_1.requireAuth, security_1.authRateLimiter, csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const dbUser = await prisma_1.prisma.user.findUnique({ where: { id: req.user.id } });
    if (!dbUser) {
        (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
        return;
    }
    if (dbUser.isEmailVerified) {
        (0, apiResponse_1.sendError)(res, 400, "ALREADY_VERIFIED", "Your email is already verified.");
        return;
    }
    if (!dbUser.email) {
        (0, apiResponse_1.sendError)(res, 400, "NO_EMAIL", "There is no email address on this account.");
        return;
    }
    await issueEmailVerificationCode(dbUser.id, dbUser.email, dbUser.fullName);
    (0, apiResponse_1.sendData)(res, 200, { success: true });
}));
exports.authRouter.post("/login", security_1.authRateLimiter, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = auth_schemas_1.loginSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { identifier, password } = parsed.data;
    const user = await prisma_1.prisma.user.findFirst({
        where: { OR: [{ email: identifier }, { phone: identifier }] },
    });
    if (!user) {
        (0, apiResponse_1.sendError)(res, 401, "INVALID_CREDENTIALS", "Incorrect email/phone or password.");
        return;
    }
    if (!user.passwordHash) {
        (0, apiResponse_1.sendError)(res, 401, "OAUTH_ONLY_ACCOUNT", "This account uses social login. Continue with Google instead.");
        return;
    }
    const passwordMatches = await (0, passwords_1.verifyPassword)(password, user.passwordHash);
    if (!passwordMatches) {
        (0, apiResponse_1.sendError)(res, 401, "INVALID_CREDENTIALS", "Incorrect email/phone or password.");
        return;
    }
    const tokens = await (0, authTokens_1.issueTokenPair)(user);
    (0, cookies_1.setAuthCookies)(res, tokens);
    (0, apiResponse_1.sendData)(res, 200, { user: toPublicUser(user) });
}));
const PASSWORD_RESET_CODE_TTL_MS = 15 * 60 * 1000;
exports.authRouter.post("/forgot-password", security_1.authRateLimiter, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = auth_schemas_1.forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const dbUser = await prisma_1.prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (dbUser) {
        const code = (0, node_crypto_1.randomInt)(0, 1000000).toString().padStart(6, "0");
        await prisma_1.prisma.passwordResetCode.create({
            data: {
                userId: dbUser.id,
                code: (0, hash_1.sha256Hex)(code),
                expiresAt: new Date(Date.now() + PASSWORD_RESET_CODE_TTL_MS),
            },
        });
        const { subject, html, text } = (0, mailer_1.buildPasswordResetCodeEmail)(dbUser.fullName, code);
        void (0, mailer_1.sendEmail)({ to: dbUser.email, subject, html, text }).catch((err) => {
            logger_1.logger.error({ err, userId: dbUser.id }, "Failed to send password reset code");
        });
    }
    // Always respond the same way whether or not the email matched an
    // account — otherwise this endpoint becomes an email-enumeration oracle.
    (0, apiResponse_1.sendData)(res, 200, { success: true });
}));
exports.authRouter.post("/reset-password", security_1.authRateLimiter, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = auth_schemas_1.resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { email, code, newPassword } = parsed.data;
    const dbUser = await prisma_1.prisma.user.findUnique({ where: { email } });
    const matchingCode = dbUser
        ? await prisma_1.prisma.passwordResetCode.findFirst({
            where: {
                userId: dbUser.id,
                code: (0, hash_1.sha256Hex)(code),
                consumedAt: null,
                expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: "desc" },
        })
        : null;
    if (!dbUser || !matchingCode) {
        (0, apiResponse_1.sendError)(res, 400, "INVALID_CODE", "That code is invalid or has expired.");
        return;
    }
    const passwordHash = await (0, passwords_1.hashPassword)(newPassword);
    await prisma_1.prisma.$transaction([
        prisma_1.prisma.passwordResetCode.update({
            where: { id: matchingCode.id },
            data: { consumedAt: new Date() },
        }),
        // Resetting a password is a "this account may have been at risk"
        // signal — sign every other session out rather than leaving old
        // refresh tokens usable.
        prisma_1.prisma.refreshToken.updateMany({
            where: { userId: dbUser.id, revokedAt: null },
            data: { revokedAt: new Date() },
        }),
        prisma_1.prisma.user.update({
            where: { id: dbUser.id },
            data: { passwordHash },
        }),
    ]);
    (0, apiResponse_1.sendData)(res, 200, { success: true });
}));
exports.authRouter.post("/refresh", (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const rawToken = req.cookies?.[cookies_1.REFRESH_TOKEN_COOKIE];
    if (!rawToken) {
        (0, apiResponse_1.sendError)(res, 401, "MISSING_REFRESH_TOKEN", "No active session.");
        return;
    }
    try {
        const tokens = await (0, authTokens_1.rotateRefreshToken)(rawToken);
        (0, cookies_1.setAuthCookies)(res, tokens);
        (0, apiResponse_1.sendData)(res, 200, { success: true });
    }
    catch (err) {
        (0, cookies_1.clearAuthCookies)(res);
        if (err instanceof authTokens_1.RefreshTokenError) {
            (0, apiResponse_1.sendError)(res, 401, "INVALID_REFRESH_TOKEN", err.message);
            return;
        }
        throw err;
    }
}));
exports.authRouter.post("/logout", csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const rawToken = req.cookies?.[cookies_1.REFRESH_TOKEN_COOKIE];
    if (rawToken) {
        await (0, authTokens_1.revokeRefreshToken)(rawToken);
    }
    (0, cookies_1.clearAuthCookies)(res);
    (0, apiResponse_1.sendData)(res, 200, { success: true });
}));
exports.authRouter.get("/me", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const user = await prisma_1.prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
        (0, cookies_1.clearAuthCookies)(res);
        (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
        return;
    }
    (0, apiResponse_1.sendData)(res, 200, { user: toPublicUser(user) });
}));
async function findOrCreateOAuthUser(provider, profile, roleChoice) {
    const existingAccount = await prisma_1.prisma.oAuthAccount.findUnique({
        where: {
            provider_providerAccountId: { provider, providerAccountId: profile.providerAccountId },
        },
        include: { user: true },
    });
    if (existingAccount) {
        if (!existingAccount.user.avatarUrl && profile.avatarUrl) {
            const updatedUser = await prisma_1.prisma.user.update({
                where: { id: existingAccount.userId },
                data: { avatarUrl: profile.avatarUrl },
            });
            return { user: updatedUser };
        }
        return { user: existingAccount.user };
    }
    if (!profile.email) {
        return { error: "oauth_email_required" };
    }
    const existingUserByEmail = await prisma_1.prisma.user.findUnique({ where: { email: profile.email } });
    if (existingUserByEmail) {
        await prisma_1.prisma.oAuthAccount.create({
            data: {
                provider,
                providerAccountId: profile.providerAccountId,
                userId: existingUserByEmail.id,
            },
        });
        if (!existingUserByEmail.avatarUrl && profile.avatarUrl) {
            const updatedUser = await prisma_1.prisma.user.update({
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
    let role = "USER";
    let accountType = "HOUSEHOLD";
    if (roleChoice === "COLLECTOR") {
        role = "COLLECTOR";
        accountType = null;
    }
    const user = await prisma_1.prisma.user.create({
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
async function completeOAuthLogin(provider, profile, roleChoice) {
    try {
        const result = await findOrCreateOAuthUser(provider, profile, roleChoice);
        if ("error" in result) {
            return { redirectUrl: loginErrorRedirect(result.error) };
        }
        const tokens = await (0, authTokens_1.issueTokenPair)(result.user);
        return { redirectUrl: `${FRONTEND_ORIGIN}${POST_LOGIN_REDIRECT_PATH}`, tokens };
    }
    catch (err) {
        logger_1.logger.error({ err, provider }, "OAuth login failed unexpectedly");
        return { redirectUrl: loginErrorRedirect("oauth_failed") };
    }
}
exports.authRouter.get("/google", security_1.authRateLimiter, (req, res) => {
    const { roleChoice } = req.query;
    if (!(0, google_1.isGoogleOAuthConfigured)()) {
        (0, apiResponse_1.sendError)(res, 503, "OAUTH_NOT_CONFIGURED", "Google sign-in is not available right now.");
        return;
    }
    const state = (0, node_crypto_1.randomBytes)(16).toString("hex");
    res.cookie(cookies_1.OAUTH_STATE_COOKIE, state, {
        ...security_1.secureCookieOptions,
        maxAge: OAUTH_STATE_COOKIE_MAX_AGE_MS,
    });
    if (roleChoice && typeof roleChoice === "string") {
        res.cookie("oauth_role_choice", roleChoice, {
            ...security_1.secureCookieOptions,
            maxAge: 10 * 60 * 1000,
        });
    }
    res.redirect((0, google_1.buildGoogleAuthorizationUrl)(state));
});
exports.authRouter.get("/google/callback", security_1.authRateLimiter, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const { code, state, error } = req.query;
    const expectedState = req.cookies?.[cookies_1.OAUTH_STATE_COOKIE];
    res.clearCookie(cookies_1.OAUTH_STATE_COOKIE, security_1.secureCookieOptions);
    if (error) {
        res.redirect(loginErrorRedirect("oauth_denied"));
        return;
    }
    if (!expectedState || state !== expectedState || typeof code !== "string") {
        res.redirect(loginErrorRedirect("oauth_state_mismatch"));
        return;
    }
    const roleChoice = req.cookies?.["oauth_role_choice"];
    res.clearCookie("oauth_role_choice", security_1.secureCookieOptions);
    let profile;
    try {
        profile = await (0, google_1.exchangeGoogleCode)(code);
    }
    catch {
        res.redirect(loginErrorRedirect("oauth_exchange_failed"));
        return;
    }
    const { redirectUrl, tokens } = await completeOAuthLogin("GOOGLE", profile, roleChoice);
    if (tokens)
        (0, cookies_1.setAuthCookies)(res, tokens);
    res.redirect(redirectUrl);
}));
