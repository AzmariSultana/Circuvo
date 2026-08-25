"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OAUTH_STATE_COOKIE = exports.CSRF_COOKIE = exports.REFRESH_TOKEN_COOKIE = exports.ACCESS_TOKEN_COOKIE = void 0;
exports.setAuthCookies = setAuthCookies;
exports.clearAuthCookies = clearAuthCookies;
const node_crypto_1 = require("node:crypto");
const security_1 = require("../middleware/security");
exports.ACCESS_TOKEN_COOKIE = "access_token";
exports.REFRESH_TOKEN_COOKIE = "refresh_token";
exports.CSRF_COOKIE = "csrf_token";
exports.OAUTH_STATE_COOKIE = "oauth_state";
function parseDurationMs(duration) {
    const match = /^(\d+)\s*(ms|s|m|h|d)?$/.exec(duration.trim());
    if (!match) {
        throw new Error(`Unrecognized duration format: "${duration}"`);
    }
    const value = Number(match[1]);
    const unit = match[2] ?? "ms";
    const unitMs = {
        ms: 1,
        s: 1000,
        m: 60 * 1000,
        h: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000,
    };
    return value * unitMs[unit];
}
function accessTokenMaxAge() {
    return parseDurationMs(process.env.JWT_ACCESS_EXPIRES_IN ?? "15m");
}
function refreshTokenMaxAge() {
    return parseDurationMs(process.env.JWT_REFRESH_EXPIRES_IN ?? "7d");
}
function setAuthCookies(res, tokens) {
    res.cookie(exports.ACCESS_TOKEN_COOKIE, tokens.accessToken, {
        ...security_1.secureCookieOptions,
        maxAge: accessTokenMaxAge(),
    });
    res.cookie(exports.REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
        ...security_1.secureCookieOptions,
        maxAge: refreshTokenMaxAge(),
    });
    res.cookie(exports.CSRF_COOKIE, (0, node_crypto_1.randomBytes)(32).toString("hex"), {
        ...security_1.secureCookieOptions,
        httpOnly: false,
        maxAge: refreshTokenMaxAge(),
    });
}
function clearAuthCookies(res) {
    res.clearCookie(exports.ACCESS_TOKEN_COOKIE, security_1.secureCookieOptions);
    res.clearCookie(exports.REFRESH_TOKEN_COOKIE, security_1.secureCookieOptions);
    res.clearCookie(exports.CSRF_COOKIE, { ...security_1.secureCookieOptions, httpOnly: false });
}
