import { publicRateLimiter } from "../middleware/security";
import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { sendData, sendPaginated } from "../lib/apiResponse";
import { sendValidationError } from "../lib/validationError";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";
import { createFeedbackSchema } from "./feedback.schemas";

export const feedbackRouter = Router();

// POST /api/feedback - Public route to submit feedback
feedbackRouter.post(
  "/",
  publicRateLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const parseResult = createFeedbackSchema.safeParse(req.body);
    if (!parseResult.success) {
      return sendValidationError(res, parseResult.error);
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

// GET /api/feedback/stats - Admin route for average scores across ALL feedback
feedbackRouter.get(
  "/stats",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const aggregate = await prisma.systemFeedback.aggregate({
      _count: { _all: true },
      _avg: { helpInRealLife: true, positiveImpact: true, rating: true },
    });

    return sendData(res, 200, {
      total: aggregate._count._all,
      averages: {
        helpful: aggregate._avg.helpInRealLife ?? 0,
        impact: aggregate._avg.positiveImpact ?? 0,
        rating: aggregate._avg.rating ?? 0,
      },
    });
  })
);

// GET /api/feedback - Admin route to view feedback, newest first, paginated
feedbackRouter.get(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const query = paginationQuerySchema.parse(req.query);
    const feedbackList = await prisma.systemFeedback.findMany({
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
    });
    const { items, nextCursor } = paginateResults(feedbackList, query.limit);

    return sendPaginated(res, 200, items, nextCursor);
  })
);
