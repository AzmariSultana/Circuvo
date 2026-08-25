"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.secureCookieOptions = exports.uploadRateLimiter = exports.authRateLimiter = exports.generalRateLimiter = exports.helmetMiddleware = void 0;
exports.noStoreMiddleware = noStoreMiddleware;
const helmet_1 = __importDefault(require("helmet"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const env_1 = require("../lib/env");
exports.helmetMiddleware = (0, helmet_1.default)();
function noStoreMiddleware(_req, res, next) {
    res.setHeader("Cache-Control", "no-store");
    next();
}
exports.generalRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
});
exports.authRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env_1.env.NODE_ENV === "test",
    message: {
        error: "Too many attempts. Please try again later.",
    },
});
// Tighter limit for image upload / AI analysis endpoints — these are
// memory-intensive (sharp + Gemini) so we cap at 20 per 15 min per IP.
exports.uploadRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        error: "Too many upload requests. Please try again later.",
    },
});
function getCookieDomain() {
    if (env_1.env.NODE_ENV !== "production")
        return undefined;
    try {
        const origin = env_1.env.CLIENT_ORIGIN[0];
        const hostname = new URL(origin).hostname;
        const parts = hostname.split(".");
        if (parts.length >= 2) {
            return "." + parts.slice(-2).join(".");
        }
        return "." + hostname;
    }
    catch {
        return undefined;
    }
}
exports.secureCookieOptions = {
    httpOnly: true,
    secure: env_1.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    domain: getCookieDomain(),
};
