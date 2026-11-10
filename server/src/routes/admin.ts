import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendPaginated, sendError } from "../lib/apiResponse";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";
import { VerificationStatus, PickupStatus, RoutePlanStatus, WasteCategory, ComplaintStatus, Prisma } from "@prisma/client";
import { createNotification } from "../lib/notifications";
import { sendEmail, buildAccountStatusEmail } from "../lib/mailer";
import { logger } from "../lib/logger";
import { toPublicCollectorProfile } from "./users";
import { releaseActiveWork } from "../lib/releaseActiveWork";
import { getIO, userRoomName } from "../realtime/socket";
import { updateComplaintStatusSchema } from "./complaints.schemas";
import { hashPassword } from "../lib/passwords";
import { getDataSharingSettings, updateDataSharingSettings } from "../lib/dataSharingSettings";
import { getWasteReport } from "../lib/wasteReport";
import { dhakaDayKey, startOfTodayInDhaka } from "../lib/dhakaTime";

export const adminRouter = Router();

const verifySchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
  rejectionReason: z.string().optional(),
});

adminRouter.get(
  "/overview",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const startOfToday = startOfTodayInDhaka();

    const [activeRoutes, pendingPickups, completedPickupsToday, pendingCollectors, pendingWasteAnalysisReviews] =
      await Promise.all([
        prisma.routePlan.count({ where: { status: RoutePlanStatus.ACTIVE } }),
        prisma.pickupRequest.count({ where: { status: PickupStatus.PENDING } }),
        prisma.pickupRequest.count({
          where: {
            status: PickupStatus.COMPLETED,
            completedAt: { gte: startOfToday },
          },
        }),
        prisma.collectorProfile.count({ where: { verificationStatus: VerificationStatus.PENDING } }),
        prisma.wasteAnalysisReport.count({ where: { needsAdminReview: true } }),
      ]);

    sendData(res, 200, {
      activeRoutes,
      pendingPickups,
      completedPickupsToday,
      pendingCollectors,
      pendingWasteAnalysisReviews,
    });
  }),
);

function bucketByDay(dates: Date[]): { date: string; count: number }[] {
  const counts: Record<string, number> = {};
  for (const d of dates) {
    const key = dhakaDayKey(d);
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.keys(counts)
    .sort()
    .map((date) => ({ date, count: counts[date] }));
}

adminRouter.get(
  "/overview-trends",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [pickups, complaints] = await Promise.all([
      prisma.pickupRequest.findMany({
        where: { status: PickupStatus.COMPLETED, completedAt: { gte: thirtyDaysAgo } },
        select: { completedAt: true },
      }),
      prisma.complaint.findMany({
        where: { createdAt: { gte: thirtyDaysAgo } },
        select: { createdAt: true },
      }),
    ]);

    sendData(res, 200, {
      pickupsCompleted: bucketByDay(pickups.map((p) => p.completedAt!)),
      complaintsFiled: bucketByDay(complaints.map((c) => c.createdAt)),
    });
  }),
);

const updateMarketPriceSchema = z
  .object({
    pricePerKgMin: z.number().min(0),
    pricePerKgMax: z.number().min(0),
  })
  .refine((data) => data.pricePerKgMax >= data.pricePerKgMin, {
    message: "Max price must be greater than or equal to min price.",
    path: ["pricePerKgMax"],
  });

adminRouter.get(
  "/market-prices",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const prices = await prisma.scrapMarketPrice.findMany();
    // Return a map of category -> price range for easy usage in frontend
    const priceMap = prices.reduce(
      (acc, p) => ({ ...acc, [p.category]: { min: p.pricePerKgMin, max: p.pricePerKgMax } }),
      {} as Record<string, { min: number; max: number }>,
    );
    sendData(res, 200, { prices: priceMap });
  }),
);

adminRouter.patch(
  "/market-prices/:category",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateMarketPriceSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const { category } = req.params;
    if (!(category in WasteCategory)) {
      sendError(res, 400, "VALIDATION_ERROR", "Invalid waste category");
      return;
    }

    const { pricePerKgMin, pricePerKgMax } = parsed.data;
    const updated = await prisma.scrapMarketPrice.upsert({
      where: { category: category as WasteCategory },
      update: { pricePerKgMin, pricePerKgMax },
      create: { category: category as WasteCategory, pricePerKgMin, pricePerKgMax },
    });

    sendData(res, 200, { price: updated });
  }),
);

const adminCollectorsQuerySchema = paginationQuerySchema.extend({
  search: z.string().trim().max(200).optional(),
  verificationStatus: z.nativeEnum(VerificationStatus).optional(),
  isBanned: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
});

adminRouter.get(
  "/collectors",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const query = adminCollectorsQuerySchema.parse(req.query);

    const userFilter: Prisma.UserWhereInput = {};
    if (query.isBanned !== undefined) userFilter.isBanned = query.isBanned;
    if (query.search) {
      userFilter.OR = [
        { fullName: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
      ];
    }

    // Most recently active first. Submitting a profile-update request bumps
    // the profile's updatedAt, so one indexed ORDER BY covers both cases and
    // the database pages it — no loading every collector into memory.
    const collectors = await prisma.collectorProfile.findMany({
      where: {
        ...(query.verificationStatus ? { verificationStatus: query.verificationStatus } : {}),
        ...(Object.keys(userFilter).length > 0 ? { user: userFilter } : {}),
      },
      include: {
        user: {
          include: {
            profileUpdateRequests: { where: { status: "PENDING" }, take: 1 }
          }
        },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      ...paginationArgs(query),
    });

    const { items, nextCursor } = paginateResults(collectors, query.limit);

    const complaintCounts = await prisma.complaint.groupBy({
      by: ["againstUserId"],
      where: { againstUserId: { in: items.map((c) => c.user.id) } },
      _count: true,
    });
    const complaintCountByUserId = new Map(complaintCounts.map((c) => [c.againstUserId, c._count]));

    const publicCollectors = items.map((c) => ({
      ...toPublicCollectorProfile(c),
      complaintCount: complaintCountByUserId.get(c.user.id) ?? 0,
      user: {
        id: c.user.id,
        email: c.user.email,
        phone: c.user.phone,
        fullName: c.user.fullName,
        avatarUrl: c.user.avatarUrl,
        isBanned: c.user.isBanned,
        bannedAt: c.user.bannedAt,
        createdAt: c.user.createdAt,
        cityCorporation: c.user.cityCorporation,
      },
      pendingProfileUpdate: c.user.profileUpdateRequests?.[0] ?? null,
    }));

    sendPaginated(res, 200, publicCollectors, nextCursor);
  }),
);

const banSchema = z.object({
  action: z.enum(["BAN", "UNBAN"]),
});

adminRouter.post(
  "/collectors/:id/ban",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = banSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const { id } = req.params;
    const { action } = parsed.data;

    const collector = await prisma.collectorProfile.findUnique({ where: { userId: id } });
    if (!collector) {
      sendError(res, 404, "NOT_FOUND", "Collector not found.");
      return;
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        isBanned: action === "BAN",
        bannedAt: action === "BAN" ? new Date() : null,
      },
    });

    if (action === "BAN") {
      // Cut access now, not in 15 minutes: kill refresh tokens and live sockets,
      // and hand their jobs back to the board so households aren't stranded.
      await prisma.refreshToken.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      getIO().in(userRoomName(id)).disconnectSockets(true);
      await releaseActiveWork(id, "was suspended");
    }

    const banEmailTitle = action === "BAN" ? "Your Circuvo Collector Account Has Been Suspended" : "Your Circuvo Collector Account Has Been Reinstated";
    const banEmailMessage =
      action === "BAN"
        ? "Your Circuvo collector account has been suspended due to a violation of our platform policies. You will not be able to log in or access pickup requests while suspended. If you believe this was a mistake, please contact Circuvo support."
        : "Your Circuvo collector account has been reinstated. You can now log in and resume collecting.";
    const { subject, html, text } = buildAccountStatusEmail(updated.fullName, banEmailTitle, banEmailMessage);
    void sendEmail({ to: updated.email, subject, html, text }).catch((err) => {
      logger.error({ err, userId: id }, "Failed to send collector ban status email");
    });

    sendData(res, 200, {
      user: {
        id: updated.id,
        isBanned: updated.isBanned,
        bannedAt: updated.bannedAt,
      },
    });
  }),
);

adminRouter.patch(
  "/collectors/:id/verify",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const { action, rejectionReason } = parsed.data;
    const { id } = req.params;

    const collector = await prisma.collectorProfile.findUnique({
      where: { userId: id },
    });

    if (!collector) {
      sendError(res, 404, "NOT_FOUND", "Collector not found.");
      return;
    }

    const updated = await prisma.collectorProfile.update({
      where: { userId: id },
      data: {
        verificationStatus: action === "APPROVE" ? VerificationStatus.APPROVED : VerificationStatus.REJECTED,
        verificationRejectionReason: action === "REJECT" ? rejectionReason : null,
        verificationReviewedAt: new Date(),
        verificationReviewedByAdminId: req.user!.id,
      },
      include: {
        user: true,
      }
    });

    const publicCollector = {
      ...toPublicCollectorProfile(updated),
      user: {
        id: updated.user.id,
        email: updated.user.email,
        phone: updated.user.phone,
        fullName: updated.user.fullName,
        avatarUrl: updated.user.avatarUrl,
      }
    };

    const verificationTitle = action === "APPROVE" ? "Collector Account Verified" : "Collector Verification Rejected";
    const verificationMessage =
      action === "APPROVE"
        ? "You're verified! You can now view and bid on open pickup requests."
        : `Your collector verification was rejected.${rejectionReason ? ` Reason: ${rejectionReason}` : " Please review your submitted documents and try again."}`;

    void createNotification({
      userId: id,
      type: "VERIFICATION_UPDATE",
      title: verificationTitle,
      message: verificationMessage,
    });

    const { subject, html, text } = buildAccountStatusEmail(updated.user.fullName, verificationTitle, verificationMessage);
    void sendEmail({ to: updated.user.email, subject, html, text }).catch((err) => {
      logger.error({ err, userId: id }, "Failed to send collector verification status email");
    });

    sendData(res, 200, { collector: publicCollector });
  }),
);

const profileUpdateActionSchema = z.object({
  action: z.enum(["APPROVE", "REJECT"]),
});

adminRouter.post(
  "/collectors/:id/profile-updates/:requestId",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = profileUpdateActionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const { action } = parsed.data;
    const { id, requestId } = req.params;

    const request = await prisma.collectorProfileUpdateRequest.findUnique({
      where: { id: requestId },
      include: { collector: true },
    });

    if (!request || request.collectorId !== id) {
      sendError(res, 404, "NOT_FOUND", "Profile update request not found.");
      return;
    }

    if (request.status !== "PENDING") {
      sendError(res, 400, "INVALID_STATE", "Request is no longer pending.");
      return;
    }

    if (action === "APPROVE") {
      const changes: any = request.requestedChanges;
      const { cityCorporation, vehicleType, vehicleNumber, licenseNumber, nidNumber, serviceArea, serviceAreaPlaceId, serviceAreaLatitude, serviceAreaLongitude, serviceAreaRadiusKm } = changes;
      
      await prisma.$transaction(async (tx) => {
        await tx.collectorProfileUpdateRequest.update({
          where: { id: requestId },
          data: {
            status: "APPROVED",
            reviewedAt: new Date(),
            reviewedById: req.user!.id,
          },
        });

        await tx.collectorProfile.update({
          where: { userId: id },
          data: {
            ...(vehicleType !== undefined && { vehicleType }),
            ...(vehicleNumber !== undefined && { vehicleNumber }),
            ...(licenseNumber !== undefined && { licenseNumber }),
            ...(nidNumber !== undefined && { nidNumber }),
            ...(serviceArea !== undefined && { serviceArea }),
            ...(serviceAreaPlaceId !== undefined && { serviceAreaPlaceId }),
            ...(serviceAreaLatitude !== undefined && { serviceAreaLatitude }),
            ...(serviceAreaLongitude !== undefined && { serviceAreaLongitude }),
            ...(serviceAreaRadiusKm !== undefined && { serviceAreaRadiusKm }),
          },
        });

        if (cityCorporation !== undefined) {
          await tx.user.update({
            where: { id },
            data: { cityCorporation },
          });
        }
      });

      void createNotification({
        userId: id,
        type: "VERIFICATION_UPDATE",
        title: "Profile Update Approved",
        message: "Your requested profile update has been approved and applied to your account.",
      });

      sendData(res, 200, { success: true });
    } else {
      await prisma.collectorProfileUpdateRequest.update({
        where: { id: requestId },
        data: {
          status: "REJECTED",
          reviewedAt: new Date(),
          reviewedById: req.user!.id,
        },
      });

      void createNotification({
        userId: id,
        type: "VERIFICATION_UPDATE",
        title: "Profile Update Rejected",
        message: "Your requested profile update was rejected. Please review your information and submit a new request if needed.",
      });

      sendData(res, 200, { success: true });
    }
  }),
);

const adminComplaintsQuerySchema = paginationQuerySchema.extend({
  status: z.nativeEnum(ComplaintStatus).optional(),
  search: z.string().trim().max(200).optional(),
});

adminRouter.get(
  "/complaints",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const query = adminComplaintsQuerySchema.parse(req.query);
    const complaints = await prisma.complaint.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.search
          ? {
              OR: [
                { complainant: { fullName: { contains: query.search, mode: "insensitive" } } },
                { complainant: { email: { contains: query.search, mode: "insensitive" } } },
                { againstUser: { fullName: { contains: query.search, mode: "insensitive" } } },
                { againstUser: { email: { contains: query.search, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      include: {
        complainant: { select: { id: true, fullName: true, email: true, role: true } },
        againstUser: { select: { id: true, fullName: true, email: true, role: true } },
        pickupRequest: {
          select: {
            id: true,
            status: true,
            stopEvents: {
              orderBy: { createdAt: "desc" },
              include: { collector: { select: { id: true, fullName: true } } },
            },
          },
        },
        resolvedByAdmin: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
    });
    const { items, nextCursor } = paginateResults(complaints, query.limit);

    sendPaginated(res, 200, items, nextCursor);
  }),
);

adminRouter.patch(
  "/complaints/:id/status",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateComplaintStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const { status, resolutionNotes } = parsed.data;
    const { id } = req.params;

    const complaint = await prisma.complaint.findUnique({
      where: { id },
      include: { complainant: true },
    });

    if (!complaint) {
      sendError(res, 404, "NOT_FOUND", "Complaint not found.");
      return;
    }

    const updated = await prisma.complaint.update({
      where: { id },
      data: {
        status,
        resolutionNotes,
        resolvedAt: status === "RESOLVED" || status === "DISMISSED" ? new Date() : null,
        resolvedByAdminId: req.user!.id,
      },
      include: {
        complainant: { select: { id: true, fullName: true, email: true, role: true } },
        againstUser: { select: { id: true, fullName: true, email: true, role: true } },
        pickupRequest: { select: { id: true, status: true } },
        resolvedByAdmin: { select: { id: true, fullName: true } },
      },
    });

    if (complaint.status !== status) {
      void createNotification({
        userId: complaint.complainant.id,
        type: "COMPLAINT_UPDATE",
        title: "Complaint Status Updated",
        message: `Your complaint (ID: ${complaint.id.slice(-6).toUpperCase()}) status has been updated to ${status}.${resolutionNotes ? ` Admin Notes: ${resolutionNotes}` : ""}`,
      });

      if (complaint.againstUserId && complaint.againstUserId !== complaint.complainant.id) {
        void createNotification({
          userId: complaint.againstUserId,
          type: "COMPLAINT_UPDATE",
          title: "Complaint Against You Updated",
          message: `A complaint filed against you (ID: ${complaint.id.slice(-6).toUpperCase()}) has been updated to ${status}.${resolutionNotes ? ` Admin Notes: ${resolutionNotes}` : ""}`,
        });
      }
    }

    sendData(res, 200, { complaint: updated });
  }),
);


const wasteAnalysisReportInclude = {
  requester: { select: { id: true, fullName: true, email: true, role: true } },
  pickupRequest: { select: { id: true, status: true, pickupDate: true, pickupFormattedAddress: true } },

  reviewedByAdmin: { select: { id: true, fullName: true } },
} as const;

// Verified pickup weights and recycling impact, platform-wide and broken
// down per city corporation — distinct from the AI classification reports
// below, which come from the Vision AI review queue rather than completed
// pickups.
adminRouter.get(
  "/waste-report",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const [total, dncc, dscc] = await Promise.all([
      getWasteReport(),
      getWasteReport("DNCC"),
      getWasteReport("DSCC"),
    ]);
    sendData(res, 200, { total, byCityCorporation: { DNCC: dncc, DSCC: dscc } });
  }),
);

adminRouter.get(
  "/waste-analysis-reports",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const query = paginationQuerySchema.parse(req.query);
    const reports = await prisma.wasteAnalysisReport.findMany({
      where: { needsAdminReview: true },
      include: wasteAnalysisReportInclude,
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
    });
    const { items, nextCursor } = paginateResults(reports, query.limit);

    sendPaginated(res, 200, items, nextCursor);
  }),
);

const TOP_CLASSIFIED_PER_CATEGORY = 20;

// A report's own AI-assigned confidence is what keeps it out of the manual
// review queue in the first place (see geminiClient.ts — needsReview flips
// on below ~0.5, among other triggers). These bands are for spot-checking
// the auto-accepted population itself: MEDIUM/LOW here are still "passed",
// just borderline enough to be worth a second look.
const CONFIDENCE_HIGH = 0.85;
const CONFIDENCE_MEDIUM = 0.65;

adminRouter.get(
  "/waste-analysis-summary",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const classifiedWhere = { needsAdminReview: false } as const;

    const [
      byCategoryGroups,
      byConditionGroups,
      byRecyclabilityGroups,
      totals,
      highConfidenceCount,
      mediumConfidenceCount,
      lowConfidenceCount,
      topClassifiedByCategory,
    ] = await Promise.all([
      prisma.wasteAnalysisReport.groupBy({
        by: ["suggestedCategory"],
        where: classifiedWhere,
        _count: { _all: true },
      }),
      prisma.wasteAnalysisReport.groupBy({
        by: ["visualCondition"],
        where: classifiedWhere,
        _count: { _all: true },
      }),
      prisma.wasteAnalysisReport.groupBy({
        by: ["recyclabilityLevel"],
        where: classifiedWhere,
        _count: { _all: true },
      }),
      prisma.wasteAnalysisReport.aggregate({
        where: classifiedWhere,
        _count: { _all: true },
        _avg: { confidence: true },
        _sum: {
          estimatedScrapValue: true,
          estimatedValueMin: true,
          estimatedValueMax: true,
          estimatedCo2BenefitKg: true,
          estimatedLandfillDiversionKg: true,
        },
      }),
      prisma.wasteAnalysisReport.count({ where: { ...classifiedWhere, confidence: { gte: CONFIDENCE_HIGH } } }),
      prisma.wasteAnalysisReport.count({
        where: { ...classifiedWhere, confidence: { gte: CONFIDENCE_MEDIUM, lt: CONFIDENCE_HIGH } },
      }),
      prisma.wasteAnalysisReport.count({ where: { ...classifiedWhere, confidence: { lt: CONFIDENCE_MEDIUM } } }),
      // Top N highest-confidence, photo-bearing examples per category — run
      // per-category (rather than scanning every classified row into memory)
      // so this stays cheap regardless of how many reports exist.
      Promise.all(
        Object.values(WasteCategory).map(async (category) => {
          const items = await prisma.wasteAnalysisReport.findMany({
            where: { ...classifiedWhere, suggestedCategory: category, photoUrls: { isEmpty: false } },
            include: wasteAnalysisReportInclude,
            orderBy: { confidence: "desc" },
            take: TOP_CLASSIFIED_PER_CATEGORY,
          });
          return [category, items] as const;
        }),
      ),
    ]);

    const byCategory = Object.fromEntries(
      byCategoryGroups.filter((g) => g.suggestedCategory).map((g) => [g.suggestedCategory as string, g._count._all]),
    );
    const byCondition = Object.fromEntries(
      byConditionGroups.filter((g) => g.visualCondition).map((g) => [g.visualCondition as string, g._count._all]),
    );
    const byRecyclabilityLevel = Object.fromEntries(
      byRecyclabilityGroups.filter((g) => g.recyclabilityLevel).map((g) => [g.recyclabilityLevel as string, g._count._all]),
    );
    const topClassified = Object.fromEntries(topClassifiedByCategory.filter(([, items]) => items.length > 0));

    sendData(res, 200, {
      summary: { byCategory, byCondition, byRecyclabilityLevel },
      confidenceDistribution: {
        high: highConfidenceCount,
        medium: mediumConfidenceCount,
        low: lowConfidenceCount,
      },
      impact: {
        classifiedCount: totals._count._all,
        averageConfidence: totals._avg.confidence ?? null,
        totalEstimatedScrapValue: totals._sum.estimatedScrapValue ?? 0,
        totalEstimatedValueMin: totals._sum.estimatedValueMin ?? 0,
        totalEstimatedValueMax: totals._sum.estimatedValueMax ?? 0,
        totalCo2BenefitKg: totals._sum.estimatedCo2BenefitKg ?? 0,
        totalLandfillDiversionKg: totals._sum.estimatedLandfillDiversionKg ?? 0,
      },
      topClassified,
    });
  }),
);

const updateWasteAnalysisReviewSchema = z.object({
  status: z.enum(["REVIEWED", "DISMISSED"]),
  reviewNotes: z.string().trim().max(1000).optional(),
});

const deleteWasteAnalysisReportsSchema = z.object({
  ids: z.array(z.string()),
});

adminRouter.patch(
  "/waste-analysis-reports/:id/review",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateWasteAnalysisReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const { id } = req.params;
    const report = await prisma.wasteAnalysisReport.findUnique({ where: { id } });
    if (!report) {
      sendError(res, 404, "NOT_FOUND", "Waste analysis report not found.");
      return;
    }

    if (parsed.data.status === "DISMISSED") {
      await prisma.wasteAnalysisReport.delete({ where: { id } });
      sendData(res, 200, { deleted: true, id });
      return;
    }

    const updated = await prisma.wasteAnalysisReport.update({
      where: { id },
      data: {
        reviewStatus: parsed.data.status,
        reviewNotes: parsed.data.reviewNotes,
        reviewedAt: new Date(),
        reviewedByAdminId: req.user!.id,
        needsAdminReview: false,
      },
      include: wasteAnalysisReportInclude,
    });

    sendData(res, 200, { deleted: false, report: updated });
  }),
);

adminRouter.delete(
  "/waste-analysis-reports",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = deleteWasteAnalysisReportsSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const { count } = await prisma.wasteAnalysisReport.deleteMany({
      where: {
        id: { in: parsed.data.ids },
      },
    });

    sendData(res, 200, { deletedCount: count });
  }),
);

// Government accounts are provisioned by an admin, not self-registered
// (see selectableRole in auth.schemas.ts — GOVERNMENT isn't a choosable
// public signup role). An admin sets the initial email/password and hands
// it to the city corporation office; the account is forced to change that
// password on first login (mustChangePassword, enforced in
// PATCH /users/me/password) and has no self-service password recovery —
// if it's forgotten, the admin deletes and recreates the account.
const createGovernmentAccountSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72, "Password must be at most 72 characters"),
  cityCorporation: z.enum(["DNCC", "DSCC"]),
});

// The corporation name doubles as the account's display name — there's
// nothing else to distinguish it by (see the admin UI question that led to
// this: DNCC/DSCC already uniquely identifies who's logging in).
const CITY_CORPORATION_NAMES: Record<"DNCC" | "DSCC", string> = {
  DNCC: "Dhaka North City Corporation",
  DSCC: "Dhaka South City Corporation",
};

const governmentAccountSelect = {
  id: true,
  fullName: true,
  email: true,
  cityCorporation: true,
  mustChangePassword: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

adminRouter.get(
  "/government-accounts",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const accounts = await prisma.user.findMany({
      where: { role: "GOVERNMENT" },
      select: governmentAccountSelect,
      orderBy: { createdAt: "desc" },
    });
    sendData(res, 200, { accounts });
  }),
);

adminRouter.post(
  "/government-accounts",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = createGovernmentAccountSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const { email, password, cityCorporation } = parsed.data;
    const passwordHash = await hashPassword(password);

    try {
      const account = await prisma.user.create({
        data: {
          fullName: CITY_CORPORATION_NAMES[cityCorporation],
          email,
          passwordHash,
          role: "GOVERNMENT",
          cityCorporation,
          isEmailVerified: true,
          mustChangePassword: true,
        },
        select: governmentAccountSelect,
      });
      sendData(res, 201, { account });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        sendError(res, 409, "ACCOUNT_EXISTS", "An account with this email already exists.");
        return;
      }
      throw err;
    }
  }),
);

const resetGovernmentPasswordSchema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters").max(72, "Password must be at most 72 characters"),
});

// Preferred over delete+recreate for a forgotten password — same account,
// same id, nothing it doesn't already own is touched. Sets a new
// admin-chosen password, puts mustChangePassword back to true so the office
// is forced through the one-time change flow again on next login, and signs
// out every existing session so a stale cookie can't skip that.
adminRouter.post(
  "/government-accounts/:id/reset-password",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const account = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!account || account.role !== "GOVERNMENT") {
      sendError(res, 404, "NOT_FOUND", "Government account not found.");
      return;
    }

    const parsed = resetGovernmentPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }

    const passwordHash = await hashPassword(parsed.data.password);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: account.id },
        data: { passwordHash, mustChangePassword: true },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: account.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    sendData(res, 200, { success: true });
  }),
);

adminRouter.delete(
  "/government-accounts/:id",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const account = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!account || account.role !== "GOVERNMENT") {
      sendError(res, 404, "NOT_FOUND", "Government account not found.");
      return;
    }

    try {
      await prisma.user.delete({ where: { id: account.id } });
      sendData(res, 200, { success: true });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
        sendError(
          res,
          409,
          "HAS_RELATED_RECORDS",
          "This account has related records and can't be deleted.",
        );
        return;
      }
      throw err;
    }
  }),
);

// Controls what the GOVERNMENT role can see: showCollectorDetails gates
// everything collector-related (personal details, stock, status, completed
// pickups, total collector count/rating, and the handover workflow),
// showWasteAnalysisReport separately gates the city-wide waste/sustainability
// report. A single policy shared by every government account — see
// getDataSharingSettings / government.ts / handovers.ts.
const dataSharingSettingsSchema = z
  .object({
    showCollectorDetails: z.boolean().optional(),
    showWasteAnalysisReport: z.boolean().optional(),
  })
  .strict();

adminRouter.get(
  "/data-sharing-settings",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const settings = await getDataSharingSettings();
    sendData(res, 200, { settings });
  }),
);

adminRouter.patch(
  "/data-sharing-settings",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = dataSharingSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const settings = await updateDataSharingSettings(parsed.data);
    sendData(res, 200, { settings });
  }),
);
