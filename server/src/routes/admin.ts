import { Router, type Request, type Response } from "express";
import {
  assignCollectorByAdmin,
  callCenterAssignSchema,
  confirmWeightsForCaller,
  confirmWeightsForCallerSchema,
  createPhoneOrder,
  getCallCenterQueue,
  getNearbyCollectorsForPickup,
  lookupCaller,
  phoneOrderSchema,
} from "../lib/callCenter";
import { guessCityCorporation } from "../lib/cityCorporation";
import { invalidateMaterials } from "../lib/materials";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendPaginated, sendError } from "../lib/apiResponse";
import { sendValidationError } from "../lib/validationError";
import { formatOrderNumber } from "../lib/orderCode";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";
import { VerificationStatus, WasteCategory, ComplaintStatus, CityCorporation, VehicleType, PickupStatus, Prisma } from "@prisma/client";
import { createNotification } from "../lib/notifications";
import { logger } from "../lib/logger";
import { toPublicCollectorProfile } from "./users";
import { releaseActiveWork } from "../lib/releaseActiveWork";
import { invalidateAccountApproval } from "../lib/accountApproval";
import { updateComplaintStatusSchema } from "./complaints.schemas";
import { hashPassword } from "../lib/passwords";
import { getDataSharingSettings, updateDataSharingSettings } from "../lib/dataSharingSettings";
import { adminOverviewQuerySchema, getAdminOverview, invalidateAdminOverviewCache } from "../lib/adminOverview";
import { invalidateCache } from "../lib/cache";
import { getAdminAuditLogs, recordActorAudit, recordAdminAudit } from "../lib/adminAudit";
import { buildPhoneSearchVariants, parseAdminSearchQuery } from "../lib/adminSearch";
import {
  adminPickupActionSchema,
  adminPickupsQuerySchema,
  getAdminPickupDetail,
  listAdminPickups,
  performAdminPickupAction,
} from "../lib/adminPickups";
import {
  adminBanActionSchema,
  adminHouseholdsQuerySchema,
  adminHouseholdCitySchema,
  setPersonCityCorporation,
  banOrUnbanAccount,
  getAdminPersonDetail,
  listAdminHouseholds,
} from "../lib/adminPeople";
import {
  adminPaymentsExportQuerySchema,
  adminPaymentsQuerySchema,
  listAdminPayments,
  resolveCashDispute,
  resolveCashDisputeSchema,
  streamAdminPaymentsCsv,
} from "../lib/adminPayments";
import { adminInboxQuerySchema, getAdminInboxCounts, listAdminInbox } from "../lib/adminInbox";
import {
  getMunicipalAnalytics,
  getMunicipalTrends,
  municipalAnalyticsQuerySchema,
} from "../lib/municipalAnalytics";
import {
  adminHandoversQuerySchema,
  adminRejectHandoverSchema,
  listAdminHandovers,
  reviewHandoverAsAdmin,
} from "../lib/adminHandovers";
import {
  adminSupportThreadsQuerySchema,
  getAdminSupportThreadMessages,
  listAdminSupportThreads,
  markSupportThreadReadByAdmin,
  sendAdminSupportMessage,
  sendSupportMessageSchema,
  supportMessagesQuerySchema,
  updateAdminSupportThreadStatus,
  updateSupportThreadStatusSchema,
} from "../lib/supportChat";
import { writeRateLimiter } from "../middleware/security";

export const adminRouter = Router();

const verifySchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT"]),
    rejectionReason: z.string().trim().max(500).optional(),
  })
  // Rejecting or revoking emails the person the reason, so it's required; approving needs none.
  .refine((v) => v.action !== "REJECT" || (v.rejectionReason?.length ?? 0) >= 3, {
    path: ["rejectionReason"],
    message: "Give a reason.",
  });

adminRouter.get(
  "/overview",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminOverviewQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const overview = await getAdminOverview(parsed.data.range, parsed.data.city);
    sendData(res, 200, overview);
  }),
);

// Admin Superset Municipal Analytics: exposes trends, hotspots, categories,
// environmental impact, handovers, and insights across ALL | DNCC | DSCC.
adminRouter.get(
  "/analytics",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = municipalAnalyticsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const { range, city, trendDays } = parsed.data;
    const [analytics, trends] = await Promise.all([
      getMunicipalAnalytics(city, range),
      getMunicipalTrends(city, trendDays),
    ]);

    sendData(res, 200, {
      ...analytics,
      trendDays,
      trends,
    });
  }),
);

// Admin Centralized Material Handovers Oversight
adminRouter.get(
  "/handovers",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminHandoversQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await listAdminHandovers(parsed.data);
    sendData(res, 200, {
      handovers: result.items,
      nextCursor: result.nextCursor,
      summary: result.summary,
    });
  }),
);

adminRouter.post(
  "/handovers/:id/accept",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const result = await reviewHandoverAsAdmin({
      adminId: req.user!.id,
      handoverId: req.params.id,
      action: "ACCEPT",
    });
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message);
      return;
    }
    sendData(res, 200, { handover: result.handover });
  }),
);

adminRouter.post(
  "/handovers/:id/reject",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminRejectHandoverSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const result = await reviewHandoverAsAdmin({
      adminId: req.user!.id,
      handoverId: req.params.id,
      action: "REJECT",
      reason: parsed.data.reason,
    });
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message);
      return;
    }
    sendData(res, 200, { handover: result.handover });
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
    const editorIds = [...new Set(prices.map((p) => p.updatedById).filter((id): id is string => Boolean(id)))];
    const editors = editorIds.length
      ? await prisma.user.findMany({ where: { id: { in: editorIds } }, select: { id: true, fullName: true } })
      : [];
    const editorName = new Map(editors.map((e) => [e.id, e.fullName]));
    // category -> range, plus when it took effect and who set it (indicative, never a fixed price)
    const priceMap = prices.reduce(
      (acc, p) => ({
        ...acc,
        [p.category]: {
          min: p.pricePerKgMin,
          max: p.pricePerKgMax,
          effectiveFrom: p.effectiveFrom.toISOString(),
          updatedAt: p.updatedAt.toISOString(),
          updatedBy: p.updatedById ? (editorName.get(p.updatedById) ?? null) : null,
        },
      }),
      {} as Record<string, { min: number; max: number; effectiveFrom: string; updatedAt: string; updatedBy: string | null }>,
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
      sendValidationError(res, parsed.error);
      return;
    }

    const { category } = req.params;
    if (!(category in WasteCategory)) {
      sendError(res, 400, "VALIDATION_INVALID_VALUE", "Invalid waste category", { field: "category" });
      return;
    }

    const { pricePerKgMin, pricePerKgMax } = parsed.data;
    const updated = await prisma.scrapMarketPrice.upsert({
      where: { category: category as WasteCategory },
      update: { pricePerKgMin, pricePerKgMax, effectiveFrom: new Date(), updatedById: req.user!.id },
      create: { category: category as WasteCategory, pricePerKgMin, pricePerKgMax, updatedById: req.user!.id },
    });

    await prisma.scrapMaterial.updateMany({
      where: { key: category },
      data: { pricePerKgMin, pricePerKgMax, updatedById: req.user!.id },
    });
    void invalidateMaterials();
    void invalidateCache("landing:market-prices");
    void recordActorAudit(req.user!, {
      action: "PRICE_UPDATE",
      entityType: "PRICE",
      entityId: category,
      metadata: { pricePerKgMin, pricePerKgMax },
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
      const phoneVariants = buildPhoneSearchVariants(query.search);
      userFilter.OR = [
        { fullName: { contains: query.search, mode: "insensitive" } },
        { email: { contains: query.search, mode: "insensitive" } },
        ...phoneVariants.map((prefix) => ({ phone: { startsWith: prefix } })),
      ];
    }

    // Most recently active first. Submitting a profile-update request bumps
    // the profile's updatedAt, so one indexed ORDER BY covers both cases and
    // the database pages it, no loading every collector into memory.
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

    const collectorUserIds = items.map((c) => c.user.id);
    const [complaintCounts, completedCounts, stockSums] =
      collectorUserIds.length > 0
        ? await Promise.all([
            prisma.complaint.groupBy({
              by: ["againstUserId"],
              where: { againstUserId: { in: collectorUserIds } },
              _count: true,
            }),
            prisma.pickupRequest.groupBy({
              by: ["assignedCollectorId"],
              where: {
                assignedCollectorId: { in: collectorUserIds },
                status: PickupStatus.COMPLETED,
              },
              _count: true,
            }),
            prisma.collectorStock.groupBy({
              by: ["collectorId"],
              where: { collectorId: { in: collectorUserIds } },
              _sum: { weightKg: true },
            }),
          ])
        : [[], [], []];
    const complaintCountByUserId = new Map(complaintCounts.map((c) => [c.againstUserId, c._count]));
    const completedByCollectorId = new Map(
      completedCounts.map((c) => [c.assignedCollectorId, c._count]),
    );
    const stockByCollectorId = new Map(
      stockSums.map((s) => [s.collectorId, Math.round((s._sum.weightKg ?? 0) * 100) / 100]),
    );

    const publicCollectors = items.map((c) => ({
      ...toPublicCollectorProfile(c),
      complaintCount: complaintCountByUserId.get(c.user.id) ?? 0,
      completedPickups: completedByCollectorId.get(c.user.id) ?? 0,
      currentStockKg: stockByCollectorId.get(c.user.id) ?? 0,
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

adminRouter.get(
  "/collectors/:id",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const detail = await getAdminPersonDetail("COLLECTOR", req.params.id);
    if (!detail) {
      sendError(res, 404, "NOT_FOUND", "Collector not found.");
      return;
    }
    void recordActorAudit(req.user!, { action: "PERSON_VIEW", entityType: "COLLECTOR", entityId: req.params.id });
    sendData(res, 200, detail);
  }),
);

for (const [kind, role] of [["collectors", "COLLECTOR"], ["dealers", "DEALER"]] as const) {
  adminRouter.post(
    `/${kind}/:id/ban`,
    requireAuth,
    requireRole("ADMIN"),
    requireCsrf,
    asyncHandler(async (req: Request, res: Response) => {
      const parsed = adminBanActionSchema.safeParse(req.body);
      if (!parsed.success) {
        sendValidationError(res, parsed.error);
        return;
      }
      const result = await banOrUnbanAccount(req.params.id, req.user!.id, parsed.data, role);
      if (!result.ok) {
        sendError(res, result.status, result.code, result.message);
        return;
      }
      sendData(res, 200, { user: result.user });
    }),
  );
}

adminRouter.patch(
  "/collectors/:id/verify",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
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

    // Changed details waiting for review are decided with the profile-update buttons instead.
    const pendingUpdate = await prisma.collectorProfileUpdateRequest.findFirst({
      where: { collectorId: id, status: "PENDING" },
      select: { id: true },
    });
    if (pendingUpdate && collector.verificationStatus !== "APPROVED") {
      sendError(res, 409, "PROFILE_UPDATE_PENDING", "Review this collector's changed details first.");
      return;
    }
    const revoking = action === "REJECT" && collector.verificationStatus === "APPROVED";

    // Every approved collector belongs to a city corporation, or city figures stop adding up.
    let cityToSet: "DNCC" | "DSCC" | null = null;
    if (action === "APPROVE") {
      const owner = await prisma.user.findUnique({ where: { id }, select: { cityCorporation: true, formattedAddress: true } });
      if (!owner?.cityCorporation) {
        cityToSet = guessCityCorporation(collector.serviceArea) ?? guessCityCorporation(owner?.formattedAddress);
        if (!cityToSet) {
          sendError(res, 400, "CITY_CORPORATION_REQUIRED", "Set this collector's city corporation before approving.", { field: "cityCorporation" });
          return;
        }
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (cityToSet) await tx.user.update({ where: { id }, data: { cityCorporation: cityToSet } });
      const profile = await tx.collectorProfile.update({
        where: { userId: id },
        data: {
          verificationStatus: action === "APPROVE" ? VerificationStatus.APPROVED : VerificationStatus.REJECTED,
          verificationRejectionReason: action === "REJECT" ? rejectionReason : null,
          verificationReviewedAt: new Date(),
          verificationReviewedByAdminId: req.user!.id,
        },
        include: {
          user: true,
        },
      });
      await recordAdminAudit(tx, {
        adminId: req.user!.id,
        action: action === "APPROVE" ? "COLLECTOR_APPROVE" : revoking ? "COLLECTOR_REVOKE" : "COLLECTOR_REJECT",
        entityType: "COLLECTOR",
        entityId: id,
        reason: rejectionReason,
        metadata: { previousStatus: collector.verificationStatus },
      });
      return profile;
    });

    await invalidateAccountApproval(id);
    // A revoked collector stops working now: their jobs go back on the board, bids withdrawn.
    if (revoking) await releaseActiveWork(id, "SUSPENDED");
    void invalidateAdminOverviewCache();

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

    void createNotification({
      userId: id,
      type: "VERIFICATION_UPDATE",
      template: {
        kind: "ACCOUNT_REVIEWED",
        role: "COLLECTOR",
        decision: action === "APPROVE" ? "APPROVED" : revoking ? "REVOKED" : "REJECTED",
        reason: action === "APPROVE" ? null : (rejectionReason ?? null),
      },
      email: true,
    });


    sendData(res, 200, { collector: publicCollector });
  }),
);

const profileUpdateActionSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT"]),
    rejectionReason: z.string().trim().max(500).optional(),
  })
  .refine((v) => v.action !== "REJECT" || (v.rejectionReason?.length ?? 0) >= 3, {
    path: ["rejectionReason"],
    message: "Give a reason.",
  });

adminRouter.post(
  "/collectors/:id/profile-updates/:requestId",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = profileUpdateActionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const { action, rejectionReason } = parsed.data;
    const cleanRejectionReason = rejectionReason?.trim() || null;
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
      const changes = (request.requestedChanges ?? {}) as {
        cityCorporation?: CityCorporation;
        vehicleType?: VehicleType;
        vehicleNumber?: string;
        licenseNumber?: string;
        nidNumber?: string;
        serviceArea?: string;
        serviceAreaPlaceId?: string | null;
        serviceAreaLatitude?: number | null;
        serviceAreaLongitude?: number | null;
        serviceAreaRadiusKm?: number | null;
        verificationDocumentUrl?: string;
      };
      const { cityCorporation, vehicleType, vehicleNumber, licenseNumber, nidNumber, serviceArea, serviceAreaPlaceId, serviceAreaLatitude, serviceAreaLongitude, serviceAreaRadiusKm, verificationDocumentUrl } = changes;
      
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
            ...(verificationDocumentUrl !== undefined && { verificationDocumentUrl }),
            // The changes were the only thing holding the account: it's approved again.
            verificationStatus: VerificationStatus.APPROVED,
            verificationRejectionReason: null,
            verificationReviewedAt: new Date(),
            verificationReviewedByAdminId: req.user!.id,
          },
        });

        if (cityCorporation !== undefined) {
          await tx.user.update({
            where: { id },
            data: { cityCorporation },
          });
        }

        await recordAdminAudit(tx, {
          adminId: req.user!.id,
          action: "COLLECTOR_PROFILE_UPDATE_APPROVE",
          entityType: "COLLECTOR",
          entityId: id,
          metadata: { requestId, requestedChanges: request.requestedChanges },
        });
      });

      await invalidateAccountApproval(id);
      void invalidateAdminOverviewCache();

      void createNotification({
        userId: id,
        type: "VERIFICATION_UPDATE",
        template: { kind: "COLLECTOR_PROFILE_UPDATE_REVIEWED", approved: true },
        email: true,
      });

      sendData(res, 200, { success: true });
    } else {
      await prisma.$transaction(async (tx) => {
        await tx.collectorProfileUpdateRequest.update({
          where: { id: requestId },
          data: {
            status: "REJECTED",
            rejectionReason: cleanRejectionReason,
            reviewedAt: new Date(),
            reviewedById: req.user!.id,
          },
        });

        // The approved details stay, so a collector paused only for this review is active again.
        await tx.collectorProfile.updateMany({
          where: { userId: id, verificationStatus: VerificationStatus.PENDING },
          data: { verificationStatus: VerificationStatus.APPROVED },
        });

        await recordAdminAudit(tx, {
          adminId: req.user!.id,
          action: "COLLECTOR_PROFILE_UPDATE_REJECT",
          entityType: "COLLECTOR",
          entityId: id,
          reason: cleanRejectionReason,
          metadata: { requestId, requestedChanges: request.requestedChanges },
        });
      });

      await invalidateAccountApproval(id);
      void invalidateAdminOverviewCache();

      void createNotification({
        userId: id,
        type: "VERIFICATION_UPDATE",
        template: {
          kind: "COLLECTOR_PROFILE_UPDATE_REVIEWED",
          approved: false,
          rejectionReason: cleanRejectionReason,
        },
        email: true,
      });

      sendData(res, 200, { success: true });
    }
  }),
);

adminRouter.get(
  "/households",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminHouseholdsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const { items, nextCursor } = await listAdminHouseholds(parsed.data);
    sendPaginated(res, 200, items, nextCursor);
  }),
);

adminRouter.get(
  "/households/:id",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const detail = await getAdminPersonDetail("USER", req.params.id);
    if (!detail) {
      sendError(res, 404, "NOT_FOUND", "Household not found.");
      return;
    }
    void recordActorAudit(req.user!, { action: "PERSON_VIEW", entityType: "HOUSEHOLD", entityId: req.params.id });
    sendData(res, 200, detail);
  }),
);

// --- Call center: orders that need a phone call, nearby collectors, manual assignment, phone orders ---

adminRouter.get(
  "/call-center/queue",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    sendData(res, 200, await getCallCenterQueue());
  }),
);

adminRouter.get(
  "/call-center/pickups/:id/collectors",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const result = await getNearbyCollectorsForPickup(req.params.id);
    if (!result) {
      sendError(res, 404, "NOT_FOUND", "Pickup not found.");
      return;
    }
    sendData(res, 200, result);
  }),
);

adminRouter.post(
  "/call-center/pickups/:id/assign",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = callCenterAssignSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const result = await assignCollectorByAdmin(req.user!.id, req.params.id, parsed.data);
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message, result.params);
      return;
    }
    sendData(res, 200, result);
  }),
);

adminRouter.get(
  "/call-center/caller",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const phone = typeof req.query.phone === "string" ? req.query.phone : "";
    const result = await lookupCaller(phone);
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message, result.params);
      return;
    }
    // Looking someone up by number shows their details: record who looked.
    if (result.caller) void recordActorAudit(req.user!, { action: "PERSON_VIEW", entityType: "HOUSEHOLD", entityId: result.caller.id });
    sendData(res, 200, result);
  }),
);

adminRouter.post(
  "/call-center/orders",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = phoneOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const result = await createPhoneOrder(req.user!.id, parsed.data);
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message, result.params);
      return;
    }
    sendData(res, 201, result);
  }),
);

adminRouter.post(
  "/call-center/pickups/:id/confirm-weights",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = confirmWeightsForCallerSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const result = await confirmWeightsForCaller(req.user!.id, req.params.id);
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message, result.params);
      return;
    }
    sendData(res, 200, result);
  }),
);

adminRouter.patch(
  "/:kind(households|collectors)/:id/city",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminHouseholdCitySchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const role = req.params.kind === "collectors" ? "COLLECTOR" : "USER";
    const updated = await setPersonCityCorporation(req.user!.id, req.params.id, role, parsed.data.cityCorporation);
    if (!updated) {
      sendError(res, 404, "NOT_FOUND", "Person not found.");
      return;
    }
    sendData(res, 200, { user: updated });
  }),
);

adminRouter.post(
  "/households/:id/ban",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminBanActionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await banOrUnbanAccount(req.params.id, req.user!.id, parsed.data, "USER");
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message);
      return;
    }

    sendData(res, 200, { user: result.user });
  }),
);

adminRouter.get(
  "/pickups",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminPickupsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await listAdminPickups(parsed.data);
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message);
      return;
    }

    sendPaginated(res, 200, result.items, result.nextCursor);
  }),
);

adminRouter.get(
  "/pickups/:id",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const pickup = await getAdminPickupDetail(req.params.id);
    if (!pickup) {
      sendError(res, 404, "NOT_FOUND", "Pickup not found.");
      return;
    }
    sendData(res, 200, { pickup });
  }),
);

adminRouter.post(
  "/pickups/:id/action",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminPickupActionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await performAdminPickupAction(req.params.id, req.user!.id, parsed.data);
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message);
      return;
    }

    sendData(res, 200, { pickup: result.pickup, auditLog: result.auditLog });
  }),
);

adminRouter.get(
  "/payments",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminPaymentsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await listAdminPayments(parsed.data);
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message);
      return;
    }

    sendData(res, 200, {
      items: result.items,
      nextCursor: result.nextCursor,
      summary: result.summary,
    });
  }),
);

adminRouter.get(
  "/payments/export",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminPaymentsExportQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await streamAdminPaymentsCsv(req, res, parsed.data);
    if (!result.ok && !res.headersSent) {
      sendError(res, result.status, result.code, result.message);
    }
  }),
);

adminRouter.post(
  "/payments/:id/resolve-dispute",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = resolveCashDisputeSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await resolveCashDispute(req.params.id, req.user!.id, parsed.data);
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message);
      return;
    }

    sendData(res, 200, { payment: result.payment, auditLog: result.auditLog });
  }),
);

adminRouter.get(
  "/inbox/counts",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const counts = await getAdminInboxCounts();
    sendData(res, 200, { counts });
  }),
);

adminRouter.get(
  "/inbox",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminInboxQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const result = await listAdminInbox(parsed.data);
    if (!result.ok) {
      sendError(res, result.status, result.code, result.message);
      return;
    }

    sendData(res, 200, {
      counts: result.counts,
      items: result.items,
      nextCursor: result.nextCursor,
    });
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
    let searchWhere: Prisma.ComplaintWhereInput | undefined;
    if (query.search) {
      const parsedSearch = parseAdminSearchQuery(query.search);
      const orClauses: Prisma.ComplaintWhereInput[] = [];
      if (parsedSearch.exactId) {
        orClauses.push({ id: parsedSearch.exactId }, { pickupRequestId: parsedSearch.exactId });
      } else if (parsedSearch.shortOrderCode) {
        orClauses.push(
          { id: { endsWith: parsedSearch.shortOrderCode.toLowerCase() } },
          { pickupRequestId: { endsWith: parsedSearch.shortOrderCode.toLowerCase() } },
        );
      }
      if (parsedSearch.textQuery) {
        const q = parsedSearch.textQuery;
        orClauses.push(
          { complainant: { fullName: { contains: q, mode: "insensitive" } } },
          { complainant: { email: { contains: q, mode: "insensitive" } } },
          { againstUser: { fullName: { contains: q, mode: "insensitive" } } },
          { againstUser: { email: { contains: q, mode: "insensitive" } } },
        );
      }
      if (orClauses.length > 0) searchWhere = { OR: orClauses };
    }

    const complaints = await prisma.complaint.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(searchWhere ?? {}),
      },
      include: {
        complainant: { select: { id: true, fullName: true, email: true, phone: true, role: true } },
        againstUser: { select: { id: true, fullName: true, email: true, phone: true, role: true } },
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
      sendValidationError(res, parsed.error);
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

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.complaint.update({
        where: { id },
        data: {
          status,
          resolutionNotes,
          resolvedAt: status === "RESOLVED" || status === "DISMISSED" ? new Date() : null,
          resolvedByAdminId: req.user!.id,
        },
        include: {
          complainant: { select: { id: true, fullName: true, email: true, phone: true, role: true } },
          againstUser: { select: { id: true, fullName: true, email: true, phone: true, role: true } },
          pickupRequest: { select: { id: true, status: true } },
          resolvedByAdmin: { select: { id: true, fullName: true } },
        },
      });
      await recordAdminAudit(tx, {
        adminId: req.user!.id,
        action: "COMPLAINT_STATUS_UPDATE",
        entityType: "COMPLAINT",
        entityId: id,
        reason: resolutionNotes,
        metadata: {
          previousStatus: complaint.status,
          nextStatus: status,
          pickupRequestId: complaint.pickupRequestId,
        },
      });
      return next;
    });

    void invalidateAdminOverviewCache();

    if (complaint.status !== status) {
      const complaintCode = formatOrderNumber(complaint.id);
      void createNotification({
        userId: complaint.complainant.id,
        type: "COMPLAINT_UPDATE",
        template: {
          kind: "COMPLAINT_STATUS_UPDATED",
          complaintCode,
          againstRecipient: false,
          status,
          notes: resolutionNotes ?? null,
        },
        relatedPickupRequestId: complaint.pickupRequestId ?? undefined,
      });

      if (complaint.againstUserId && complaint.againstUserId !== complaint.complainant.id) {
        void createNotification({
          userId: complaint.againstUserId,
          type: "COMPLAINT_UPDATE",
          template: {
            kind: "COMPLAINT_STATUS_UPDATED",
            complaintCode,
            againstRecipient: true,
            status,
            notes: resolutionNotes ?? null,
          },
          relatedPickupRequestId: complaint.pickupRequestId ?? undefined,
        });
      }
    }

    sendData(res, 200, { complaint: updated });
  }),
);

const wasteAnalysisReportInclude = {
  requester: { select: { id: true, fullName: true, email: true, phone: true, role: true } },
  pickupRequest: { select: { id: true, status: true, pickupDate: true, pickupFormattedAddress: true } },
  reviewedByAdmin: { select: { id: true, fullName: true } },
} as const;

const updateWasteAnalysisReviewSchema = z.object({
  status: z.enum(["REVIEWED", "DISMISSED"]),
  reviewNotes: z.string().trim().max(1000).optional(),
});

adminRouter.patch(
  "/waste-analysis-reports/:id/review",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateWasteAnalysisReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const { id } = req.params;
    const report = await prisma.wasteAnalysisReport.findUnique({
      where: { id },
      include: { pickupRequest: { select: { id: true } } },
    });
    if (!report) {
      sendError(res, 404, "NOT_FOUND", "Waste analysis report not found.");
      return;
    }

    if (parsed.data.status === "DISMISSED") {
      await prisma.$transaction(async (tx) => {
        await tx.wasteAnalysisReport.delete({ where: { id } });
        await recordAdminAudit(tx, {
          adminId: req.user!.id,
          action: "WASTE_REVIEW_DISMISS",
          entityType: "WASTE_REVIEW",
          entityId: id,
          reason: parsed.data.reviewNotes,
          metadata: {
            pickupRequestId: report.pickupRequest?.id ?? null,
            suggestedCategory: report.suggestedCategory,
          },
        });
      });
      void invalidateAdminOverviewCache();
      sendData(res, 200, { deleted: true, id });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.wasteAnalysisReport.update({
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
      await recordAdminAudit(tx, {
        adminId: req.user!.id,
        action: "WASTE_REVIEW_APPROVE",
        entityType: "WASTE_REVIEW",
        entityId: id,
        reason: parsed.data.reviewNotes,
        metadata: {
          pickupRequestId: report.pickupRequest?.id ?? null,
          suggestedCategory: report.suggestedCategory,
        },
      });
      return next;
    });

    void invalidateAdminOverviewCache();
    sendData(res, 200, { deleted: false, report: updated });
  }),
);

// Government accounts are provisioned by an admin, not self-registered
// (see selectableRole in auth.schemas.ts, GOVERNMENT isn't a choosable
// public signup role). An admin sets the initial email/password and hands
// it to the city corporation office; the account is forced to change that
// password on first login (mustChangePassword, enforced in
// PATCH /users/me/password) and has no self-service password recovery,
// if it's forgotten, the admin deletes and recreates the account.
const createGovernmentAccountSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72, "Password must be at most 72 characters"),
  cityCorporation: z.enum(["DNCC", "DSCC"]),
});

// The corporation name doubles as the account's display name, there's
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
      sendValidationError(res, parsed.error);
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

// Preferred over delete+recreate for a forgotten password, same account,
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
      sendValidationError(res, parsed.error);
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

// Controls what datasets and capabilities GOVERNMENT accounts can view and act
// upon. Managed centrally by Platform Admin and enforced across every
// /government/* and /handovers (for GOVERNMENT) endpoint.
const dataSharingSettingsSchema = z
  .object({
    showOverviewSummary: z.boolean().optional(),
    showWasteAnalysisReport: z.boolean().optional(),
    showHotspotsAndTrends: z.boolean().optional(),
    showCollectorDetails: z.boolean().optional(),
    showHandovers: z.boolean().optional(),
    showReportsExport: z.boolean().optional(),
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
      sendValidationError(res, parsed.error);
      return;
    }
    const settings = await updateDataSharingSettings(parsed.data);
    await recordAdminAudit(prisma, {
      adminId: req.user!.id,
      action: "DATA_SHARING_UPDATE",
      entityType: "SETTINGS",
      entityId: "gov-data-sharing",
      metadata: parsed.data,
    }).catch((err) => logger.warn({ err }, "Failed to record data sharing audit log"));

    sendData(res, 200, { settings });
  }),
);

// ---------- Live In-App Support Chat ----------

adminRouter.get(
  "/support/threads",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = adminSupportThreadsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { items, nextCursor } = await listAdminSupportThreads(parsed.data);
    sendPaginated(res, 200, items, nextCursor);
  }),
);

adminRouter.get(
  "/support/threads/:threadId/messages",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = supportMessagesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const result = await getAdminSupportThreadMessages(req.params.threadId, parsed.data);
    if (!result) {
      sendError(res, 404, "NOT_FOUND", "Support conversation not found.");
      return;
    }
    sendData(res, 200, result);
  }),
);

adminRouter.post(
  "/support/threads/:threadId/messages",
  requireAuth,
  requireRole("ADMIN"),
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = sendSupportMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const result = await sendAdminSupportMessage(
      req.user!.id,
      req.params.threadId,
      parsed.data.content,
    );
    if (!result) {
      sendError(res, 404, "NOT_FOUND", "Support conversation not found.");
      return;
    }
    sendData(res, 201, result);
  }),
);

adminRouter.post(
  "/support/threads/:threadId/read",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const thread = await markSupportThreadReadByAdmin(req.params.threadId);
    if (!thread) {
      sendError(res, 404, "NOT_FOUND", "Support conversation not found.");
      return;
    }
    sendData(res, 200, { thread });
  }),
);

adminRouter.patch(
  "/support/threads/:threadId/status",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateSupportThreadStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const thread = await updateAdminSupportThreadStatus(
      req.user!.id,
      req.params.threadId,
      parsed.data.status,
    );
    if (!thread) {
      sendError(res, 404, "NOT_FOUND", "Support conversation not found.");
      return;
    }
    sendData(res, 200, { thread });
  }),
);

// Admin Dealers / Recyclers Management
adminRouter.get(
  "/dealers",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const [dealers, txAggregates] = await Promise.all([
      prisma.user.findMany({
        where: { role: "DEALER" },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          isBanned: true,
          cityCorporation: true,
          createdAt: true,
          dealerProfile: true,
          _count: {
            select: {
              dealerTransactionsAsDealer: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
      prisma.dealerTransaction.groupBy({
        by: ["dealerId", "status"],
        _sum: { totalWeightKg: true, totalAmountBdt: true },
        _count: { _all: true },
      }),
    ]);

    const statsByDealer = new Map<
      string,
      { acceptedKg: number; acceptedBdt: number; acceptedCount: number; pendingCount: number }
    >();
    for (const row of txAggregates) {
      const cur = statsByDealer.get(row.dealerId) ?? {
        acceptedKg: 0,
        acceptedBdt: 0,
        acceptedCount: 0,
        pendingCount: 0,
      };
      if (row.status === "ACCEPTED") {
        cur.acceptedKg = Math.round((row._sum.totalWeightKg ?? 0) * 100) / 100;
        cur.acceptedBdt = Math.round(row._sum.totalAmountBdt ?? 0);
        cur.acceptedCount = row._count._all;
      } else if (row.status === "PENDING") {
        cur.pendingCount = row._count._all;
      }
      statsByDealer.set(row.dealerId, cur);
    }

    const enrichedDealers = dealers.map((d) => ({
      ...d,
      stats: statsByDealer.get(d.id) ?? {
        acceptedKg: 0,
        acceptedBdt: 0,
        acceptedCount: 0,
        pendingCount: 0,
      },
    }));

    sendData(res, 200, { dealers: enrichedDealers });
  }),
);

// Everything the admin needs to judge a dealer: contact, business details, purchases, stock, history.
adminRouter.get(
  "/dealers/:id",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id;
    const dealer = await prisma.user.findFirst({
      where: { id, role: "DEALER" },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        isBanned: true,
        bannedAt: true,
        isEmailVerified: true,
        cityCorporation: true,
        createdAt: true,
        dealerProfile: true,
      },
    });
    if (!dealer) {
      sendError(res, 404, "NOT_FOUND", "Dealer not found.");
      return;
    }
    const [byStatus, recentTransactions, inventory, auditLogs] = await Promise.all([
      prisma.dealerTransaction.groupBy({
        by: ["status"],
        where: { dealerId: id },
        _sum: { totalWeightKg: true, totalAmountBdt: true },
        _count: { _all: true },
      }),
      prisma.dealerTransaction.findMany({
        where: { dealerId: id },
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          status: true,
          totalWeightKg: true,
          totalAmountBdt: true,
          initiatedBy: true,
          createdAt: true,
          completedAt: true,
          collector: { select: { id: true, fullName: true } },
        },
      }),
      prisma.dealerInventory.findMany({ where: { dealerId: id, weightKg: { gt: 0 } }, orderBy: { weightKg: "desc" } }),
      getAdminAuditLogs("DEALER", id, 30),
    ]);
    const totals = Object.fromEntries(
      byStatus.map((r) => [
        r.status,
        { count: r._count._all, kg: Math.round((r._sum.totalWeightKg ?? 0) * 100) / 100, bdt: Math.round(r._sum.totalAmountBdt ?? 0) },
      ]),
    );
    void recordActorAudit(req.user!, { action: "PERSON_VIEW", entityType: "DEALER", entityId: id });
    sendData(res, 200, { dealer, totals, recentTransactions, inventory, auditLogs });
  }),
);

adminRouter.post(
  "/dealers/:userId/verify",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const { userId } = req.params;
    const { action, rejectionReason } = parsed.data;
    const newStatus =
      action === "APPROVE" ? VerificationStatus.APPROVED : VerificationStatus.REJECTED;

    const current = await prisma.dealerProfile.findUnique({ where: { userId }, select: { verificationStatus: true } });
    if (!current) {
      sendError(res, 404, "NOT_FOUND", "Dealer not found.");
      return;
    }
    const revoking = action === "REJECT" && current.verificationStatus === "APPROVED";

    const updated = await prisma.dealerProfile.update({
      where: { userId },
      data: {
        verificationStatus: newStatus,
        verificationReviewedAt: new Date(),
        verificationReviewedByAdminId: req.user!.id,
        verificationRejectionReason: action === "REJECT" ? (rejectionReason ?? null) : null,
      },
    });

    await recordAdminAudit(prisma, {
      adminId: req.user!.id,
      action: action === "APPROVE" ? "DEALER_APPROVE" : revoking ? "DEALER_REVOKE" : "DEALER_REJECT",
      entityType: "DEALER",
      entityId: userId,
      reason: rejectionReason ?? null,
    });

    await invalidateAccountApproval(userId);
    void invalidateAdminOverviewCache();
    void createNotification({
      userId,
      type: "VERIFICATION_UPDATE",
      template: {
        kind: "ACCOUNT_REVIEWED",
        role: "DEALER",
        decision: action === "APPROVE" ? "APPROVED" : revoking ? "REVOKED" : "REJECTED",
        reason: action === "APPROVE" ? null : (rejectionReason ?? null),
      },
      url: "/dealer/profile",
      email: true,
    });

    sendData(res, 200, { dealerProfile: updated });
  }),
);

// Admin Government Programs Management
adminRouter.get(
  "/programs",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const programs = await prisma.governmentProgram.findMany({
      orderBy: [{ status: "asc" }, { startDate: "desc" }],
    });
    sendData(res, 200, { programs });
  }),
);

adminRouter.patch(
  "/programs/:id/status",
  requireAuth,
  requireRole("ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const statusSchema = z.object({
      status: z.enum(["PLANNED", "ONGOING", "COMPLETED"]),
    });
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const updated = await prisma.governmentProgram.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
    });

    void invalidateAdminOverviewCache();
    sendData(res, 200, { program: updated });
  }),
);

// Admin Audit Logs Viewer
adminRouter.get(
  "/audit-logs",
  requireAuth,
  requireRole("ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const logs = await prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        admin: {
          select: { id: true, fullName: true, email: true },
        },
      },
    });

    sendData(res, 200, { logs });
  }),
);
