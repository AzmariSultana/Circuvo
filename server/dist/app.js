"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const env_1 = require("./lib/env");
const security_1 = require("./middleware/security");
const requestLogger_1 = require("./middleware/requestLogger");
const logger_1 = require("./lib/logger");
const apiResponse_1 = require("./lib/apiResponse");
const auth_1 = require("./routes/auth");
const users_1 = require("./routes/users");
const wasteAnalysis_1 = require("./routes/wasteAnalysis");
const wastePhotos_1 = require("./routes/wastePhotos");
const pickups_1 = require("./routes/pickups");
const offers_1 = require("./routes/offers");
const routes_1 = require("./routes/routes");
const rewards_1 = require("./routes/rewards");
const referrals_1 = require("./routes/referrals");
const notifications_1 = require("./routes/notifications");
const admin_1 = require("./routes/admin");
const collectors_1 = require("./routes/collectors");
const complaints_1 = require("./routes/complaints");
const messages_1 = require("./routes/messages");
const payments_1 = __importDefault(require("./routes/payments"));
const landing_1 = require("./routes/landing");
const mobileUploads_1 = require("./routes/mobileUploads");
function createApp() {
    const app = (0, express_1.default)();
    // Trust all proxy hops — Render uses multiple reverse proxy layers.
    // This ensures req.ip reflects the real client IP for rate limiting.
    if (env_1.env.NODE_ENV === "production") {
        app.set("trust proxy", true);
    }
    app.set("etag", false);
    app.use(security_1.helmetMiddleware);
    app.use(requestLogger_1.requestLogger);
    // Mobile upload endpoints are opened by phones via QR code — any origin is valid.
    // Apply open CORS to these before the restrictive global CORS middleware.
    app.use("/api/v1/mobile-uploads/session", (0, cors_1.default)({ origin: true, credentials: false }));
    app.use((0, cors_1.default)({
        origin: env_1.env.CLIENT_ORIGIN,
        credentials: true,
        maxAge: 86400, // cache preflight OPTIONS requests for 24 hours
    }));
    // Skip the general rate limiter for endpoints called on every page load.
    app.use((req, res, next) => {
        const skip = req.path === "/health" || req.path === "/api/v1/auth/me";
        if (skip)
            return next();
        return (0, security_1.generalRateLimiter)(req, res, next);
    });
    app.use(express_1.default.json({ limit: "100kb" }));
    app.use(express_1.default.urlencoded({ extended: true, limit: "100kb" }));
    app.use((0, cookie_parser_1.default)());
    app.get("/health", (_req, res) => {
        res.json({ data: { status: "ok" } });
    });
    app.use("/api/v1", security_1.noStoreMiddleware);
    app.use("/api/v1/auth", auth_1.authRouter);
    app.use("/api/v1/users", users_1.usersRouter);
    app.use("/api/v1/waste-analysis", security_1.uploadRateLimiter, wasteAnalysis_1.wasteAnalysisRouter);
    app.use("/api/v1/waste-photos", security_1.uploadRateLimiter, wastePhotos_1.wastePhotosRouter);
    app.use("/api/v1/pickups", pickups_1.pickupsRouter);
    app.use("/api/v1/offers", offers_1.offersRouter);
    app.use("/api/v1/routes", routes_1.routesRouter);
    app.use("/api/v1/rewards", rewards_1.rewardsRouter);
    app.use("/api/v1/referrals", referrals_1.referralsRouter);
    app.use("/api/v1/notifications", notifications_1.notificationsRouter);
    app.use("/api/v1/admin", admin_1.adminRouter);
    app.use("/api/v1/collectors", collectors_1.collectorsRouter);
    app.use("/api/v1/complaints", complaints_1.complaintsRouter);
    app.use("/api/v1/messages", messages_1.messagesRouter);
    app.use("/api/v1/payments", payments_1.default);
    app.use("/api/v1/landing", landing_1.landingRouter);
    app.use("/api/v1/mobile-uploads", mobileUploads_1.mobileUploadsRouter);
    // 404 fallback — kept last so it never shadows a real route.
    app.use((_req, res) => {
        (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "Resource not found.");
    });
    app.use((err, req, res, _next) => {
        logger_1.logger.error({ err, path: req.path }, "Unhandled error");
        const message = err instanceof Error ? err.message : `Something went wrong on backend path ${req.path}. Please try again.`;
        (0, apiResponse_1.sendError)(res, 500, "INTERNAL_ERROR", message);
    });
    return app;
}
exports.app = createApp();
