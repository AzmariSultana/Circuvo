"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireCsrf = requireCsrf;
const node_crypto_1 = require("node:crypto");
const env_1 = require("./env");
const apiResponse_1 = require("./apiResponse");
const cookies_1 = require("./cookies");
const CSRF_HEADER = "x-csrf-token";
function tokensMatch(a, b) {
    const bufferA = Buffer.from(a);
    const bufferB = Buffer.from(b);
    return bufferA.length === bufferB.length && (0, node_crypto_1.timingSafeEqual)(bufferA, bufferB);
}
function requireCsrf(req, res, next) {
    const cookieToken = req.cookies?.[cookies_1.CSRF_COOKIE];
    const headerToken = req.headers[CSRF_HEADER];
    if (typeof cookieToken === "string" &&
        cookieToken.length > 0 &&
        typeof headerToken === "string" &&
        tokensMatch(headerToken, cookieToken)) {
        next();
        return;
    }
    // Fallback to Origin-based CSRF defense for cross-domain deployments
    // where the frontend cannot read the backend's CSRF cookie via document.cookie.
    const requestOrigin = req.headers.origin;
    if (requestOrigin && env_1.env.CLIENT_ORIGIN.includes(requestOrigin)) {
        next();
        return;
    }
    (0, apiResponse_1.sendError)(res, 403, "CSRF_TOKEN_MISMATCH", "Request could not be verified. Please refresh and try again.");
}
