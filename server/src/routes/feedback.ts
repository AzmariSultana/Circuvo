import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { sendData, sendError } from "../lib/apiResponse";
import { createFeedbackSchema } from "./feedback.schemas";

export const feedbackRouter = Router();

// POST /api/feedback - Public route to submit feedback
feedbackRouter.post(
  "/",
  asyncHandler(async (req: Request, res: Response) => {
    const parseResult = createFeedbackSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendError(res, 400, "VALIDATION_ERROR", "Invalid input data");
    }

    const data = parseResult.data;

    const feedback = await prisma.systemFeedback.create({
      data: {
        willUse: data.willUse,
        helpInRealLife: data.helpInRealLife,
        positiveImpact: data.positiveImpact,
        suggestions: data.suggestions,
        dislikes: data.dislikes,
        rating: data.rating,
      },
    });

    return sendData(res, 201, { feedback });
  })
);

// GET /api/feedback - Admin route to view feedback
feedbackRouter.get(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const feedbackList = await prisma.systemFeedback.findMany({
      orderBy: { createdAt: "desc" },
    });

    return sendData(res, 200, { feedback: feedbackList });
  })
);
