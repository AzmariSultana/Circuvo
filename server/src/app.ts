import "./lib/zodConfig";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { env } from "./lib/env";
import { helmetMiddleware, generalRateLimiter, noStoreMiddleware, uploadRateLimiter } from "./middleware/security";
import { requestLogger } from "./middleware/requestLogger";
import { logger } from "./lib/logger";
import { sendError } from "./lib/apiResponse";
import { authRouter } from "./routes/auth";
import { usersRouter } from "./routes/users";
import { wasteAnalysisRouter } from "./routes/wasteAnalysis";
import { wastePhotosRouter } from "./routes/wastePhotos";
import { pickupsRouter } from "./routes/pickups";
import { offersRouter } from "./routes/offers";
import { routesRouter } from "./routes/routes";
import { rewardsRouter } from "./routes/rewards";
import { referralsRouter } from "./routes/referrals";
import { notificationsRouter } from "./routes/notifications";
import { adminRouter } from "./routes/admin";
import { collectorsRouter } from "./routes/collectors";
import { complaintsRouter } from "./routes/complaints";
import { messagesRouter } from "./routes/messages";
import paymentsRouter from "./routes/payments";
import { landingRouter } from "./routes/landing";
import { mobileUploadsRouter } from "./routes/mobileUploads";
import { governmentRouter } from "./routes/government";
import { feedbackRouter } from "./routes/feedback";
import { handoversRouter } from "./routes/handovers";

export function createApp() {
  const app = express();

  // Trust all proxy hops — Render uses multiple reverse proxy layers.
  // This ensures req.ip reflects the real client IP for rate limiting.
  if (env.NODE_ENV === "production") {
    app.set("trust proxy", true);
  }

  app.set("etag", false);

  app.use(helmetMiddleware);
  app.use(requestLogger);
  // Mobile upload endpoints are opened by phones via QR code — any origin is valid.
  // Apply open CORS to these before the restrictive global CORS middleware.
  app.use("/api/v1/mobile-uploads/session", cors({ origin: true, credentials: false }));

  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
      maxAge: 86400, // cache preflight OPTIONS requests for 24 hours
    }),
  );
  // Skip the general rate limiter for endpoints called on every page load.
  app.use((req, res, next) => {
    const skip = req.path === "/health" || req.path === "/api/v1/auth/me";
    if (skip) return next();
    return generalRateLimiter(req, res, next);
  });
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: true, limit: "100kb" }));
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.json({ data: { status: "ok" } });
  });

  app.use("/api/v1", noStoreMiddleware);

  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/users", usersRouter);
  app.use("/api/v1/waste-analysis", uploadRateLimiter, wasteAnalysisRouter);
  app.use("/api/v1/waste-photos", uploadRateLimiter, wastePhotosRouter);
  app.use("/api/v1/pickups", pickupsRouter);
  app.use("/api/v1/offers", offersRouter);
  app.use("/api/v1/routes", routesRouter);
  app.use("/api/v1/rewards", rewardsRouter);
  app.use("/api/v1/referrals", referralsRouter);
  app.use("/api/v1/notifications", notificationsRouter);
  app.use("/api/v1/admin", adminRouter);
  app.use("/api/v1/collectors", collectorsRouter);
  app.use("/api/v1/complaints", complaintsRouter);
    app.use("/api/v1/messages", messagesRouter);
  app.use("/api/v1/payments", paymentsRouter);
  app.use("/api/v1/landing", landingRouter);
  app.use("/api/v1/mobile-uploads", mobileUploadsRouter);
  app.use("/api/v1/government", governmentRouter);
  app.use("/api/v1/feedback", feedbackRouter);
  app.use("/api/v1/handovers", handoversRouter);

  // 404 fallback — kept last so it never shadows a real route.
  app.use((_req, res) => {
    sendError(res, 404, "NOT_FOUND", "Resource not found.");
  });

  app.use(
    (err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
      logger.error({ err, path: req.path }, "Unhandled error");
      const message = err instanceof Error ? err.message : `Something went wrong on backend path ${req.path}. Please try again.`;
      sendError(res, 500, "INTERNAL_ERROR", message);
    },
  );

  return app;
}

export const app = createApp();
