import "./lib/zodConfig";
import { redis } from "./lib/redis";
import { prisma } from "./lib/prisma";
import { adminCatalogRouter, catalogRouter, inboundRouter } from "./routes/catalog";
import express from "express";
import { ZodError } from "zod";
import cors from "cors";
import cookieParser from "cookie-parser";
import { Prisma } from "@prisma/client";
import { env } from "./lib/env";
import { helmetMiddleware, generalRateLimiter, noStoreMiddleware, uploadRateLimiter } from "./middleware/security";
import { requestLogger } from "./middleware/requestLogger";
import { logger } from "./lib/logger";
import { sendError } from "./lib/apiResponse";
import { formatZodError } from "./lib/validationError";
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
import { supportRouter } from "./routes/support";
import { dealersRouter } from "./routes/dealers";

export function createApp() {
  const app = express();

  // Trust exactly the platform's proxy hops so req.ip is the real client.
  // `true` would trust a client-supplied X-Forwarded-For (rate-limit bypass).
  if (env.NODE_ENV === "production") {
    app.set("trust proxy", env.TRUST_PROXY_HOPS);
  }

  app.set("etag", false);
  app.disable("x-powered-by");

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
    const skip = req.path === "/health" || req.path === "/health/ready" || req.path === "/api/v1/auth/me";
    if (skip) return next();
    return generalRateLimiter(req, res, next);
  });
  app.use(express.json({ limit: "100kb" }));
  // Only payment-gateway callbacks post forms; flat fields, no nested-object parsing.
  app.use(express.urlencoded({ extended: false, limit: "20kb", parameterLimit: 100 }));
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.json({ data: { status: "ok" } });
  });

  // Readiness for uptime monitors: database (and Redis when configured) must answer within 3 s.
  app.get("/health/ready", async (_req, res) => {
    const within = <T,>(p: Promise<T>) =>
      Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 3000))]);
    const checks: Record<string, "ok" | "down" | "not_configured"> = { database: "down", redis: "not_configured" };
    try {
      await within(prisma.$queryRaw`SELECT 1`);
      checks.database = "ok";
    } catch {
      /* reported below */
    }
    if (redis) {
      try {
        await within(redis.ping());
        checks.redis = "ok";
      } catch {
        checks.redis = "down";
      }
    }
    const healthy = checks.database === "ok" && checks.redis !== "down";
    res.status(healthy ? 200 : 503).json({ data: { status: healthy ? "ok" : "degraded", checks } });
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
  app.use("/api/v1/support", supportRouter);
  app.use("/api/v1/dealers", dealersRouter);
  app.use("/api/v1/catalog", catalogRouter);
  app.use("/api/v1/admin/catalog", adminCatalogRouter);
  app.use("/api/v1/inbound", inboundRouter);

  // 404 fallback — kept last so it never shadows a real route.
  app.use((_req, res) => {
    sendError(res, 404, "NOT_FOUND", "Resource not found.");
  });

  // Central error handler: map known cases to proper status codes, log the
  // details, and never leak internals (SQL, stack, file paths) to the client.
  app.use(
    (err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
      if (res.headersSent) return;
      if (err instanceof SyntaxError && "body" in err) {
        sendError(res, 400, "INVALID_JSON", "The request body is not valid JSON.");
        return;
      }
      if (err && typeof err === "object" && (err as { type?: string }).type === "entity.too.large") {
        sendError(res, 413, "PAYLOAD_TOO_LARGE", "The request is too large.");
        return;
      }
      if (err instanceof ZodError) {
        const formatted = formatZodError(err);
        sendError(res, 400, formatted.code, formatted.message, formatted.params);
        return;
      }
      if (err instanceof Prisma.PrismaClientKnownRequestError) {
        // P2025: record missing, or a status-pinned update lost a race.
        if (err.code === "P2025") {
          sendError(res, 409, "CONFLICT", "This item was changed or removed. Refresh and try again.");
          return;
        }
        if (err.code === "P2002") {
          sendError(res, 409, "ALREADY_EXISTS", "This already exists.");
          return;
        }
      }
      logger.error({ err, path: req.path, method: req.method }, "Unhandled error");
      sendError(res, 500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
    },
  );

  return app;
}

export const app = createApp();
