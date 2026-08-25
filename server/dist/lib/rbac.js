"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = requireAuth;
exports.requireRole = requireRole;
const jwt_1 = require("./jwt");
const apiResponse_1 = require("./apiResponse");
const cookies_1 = require("./cookies");
function requireAuth(req, res, next) {
    const token = req.cookies?.[cookies_1.ACCESS_TOKEN_COOKIE];
    if (!token) {
        (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
        return;
    }
    try {
        const payload = (0, jwt_1.verifyAccessToken)(token);
        req.user = { id: payload.sub, role: payload.role };
        next();
    }
    catch {
        (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Your session has expired. Please sign in again.");
    }
}
function requireRole(...allowedRoles) {
    return function (req, res, next) {
        if (!req.user) {
            (0, apiResponse_1.sendError)(res, 401, "UNAUTHENTICATED", "Sign in to continue.");
            return;
        }
        if (!allowedRoles.includes(req.user.role)) {
            (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "You do not have permission to perform this action.");
            return;
        }
        next();
    };
}
