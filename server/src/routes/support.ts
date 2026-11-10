import { Router, type Request, type Response } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData } from "../lib/apiResponse";
import { requireCsrf } from "../lib/csrf";
import { requireAuth, requireRole } from "../lib/rbac";
import { publicRateLimiter, writeRateLimiter } from "../middleware/security";
import { sendValidationError } from "../lib/validationError";
import {
  getSupportHotline,
  getSupportThreadForUser,
  markSupportThreadReadByUser,
  sendSupportMessageSchema,
  sendUserSupportMessage,
  supportMessagesQuerySchema,
} from "../lib/supportChat";

export const supportRouter = Router();

supportRouter.get(
  "/config",
  publicRateLimiter,
  asyncHandler(async (_req: Request, res: Response) => {
    sendData(res, 200, { hotline: getSupportHotline() });
  }),
);

supportRouter.get(
  "/thread",
  requireAuth,
  requireRole("USER", "COLLECTOR"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = supportMessagesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await getSupportThreadForUser(req.user!.id, parsed.data);
    sendData(res, 200, result);
  }),
);

supportRouter.post(
  "/messages",
  requireAuth,
  requireRole("USER", "COLLECTOR"),
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = sendSupportMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await sendUserSupportMessage(
      req.user!.id,
      req.user!.role,
      parsed.data.content,
    );
    sendData(res, 201, result);
  }),
);

supportRouter.post(
  "/read",
  requireAuth,
  requireRole("USER", "COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    await markSupportThreadReadByUser(req.user!.id);
    sendData(res, 200, { success: true });
  }),
);
