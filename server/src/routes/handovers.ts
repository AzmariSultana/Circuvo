import { Router, type Request, type Response } from "express";
import { recordActorAudit } from "../lib/adminAudit";
import { OPEN_HANDOVER_STATUSES, canMoveHandover, isOpenHandover } from "../lib/handoverStatus";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { materialKeySchema } from "../lib/materials";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireGovernmentCity } from "../lib/rbac";
import { requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendError } from "../lib/apiResponse";
import { invalidateAdminOverviewCache } from "../lib/adminOverview";
import { getCityHandoverSummary } from "../lib/adminHandovers";
import { paginateResults, paginationArgs, paginationQuerySchema } from "../lib/pagination";
import { sendValidationError } from "../lib/validationError";
import { createNotification } from "../lib/notifications";
import { HandoverStatus, Prisma } from "@prisma/client";
import {
  getCollectorStockWithCommitments,
  recordVerifiedTransferTowardPrograms,
  removeFromStock,
} from "../lib/collectorStock";
import { startOfTodayInDhaka } from "../lib/dhakaTime";
import { getDataSharingSettings } from "../lib/dataSharingSettings";

export const handoversRouter = Router();

const listHandoversQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["ALL", "PENDING", "ACCEPTED", "REJECTED", "CLOSED"]).default("ALL"),
});

// Get collector stock & summary (never blocked by government sharing toggles)
handoversRouter.get(
  "/stock",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req: Request, res: Response) => {
    const collectorId = req.user!.id;

    const pendingHandover = await prisma.handoverRequest.findFirst({
      where: { collectorId, status: { in: OPEN_HANDOVER_STATUSES } },
    });

    const today = startOfTodayInDhaka();
    const dhakaWeekday = new Date(today.getTime() + 6 * 60 * 60 * 1000).getUTCDay();
    const weekStart = new Date(today.getTime() - dhakaWeekday * 24 * 60 * 60 * 1000);
    const collectedSince = (since: Date) =>
      prisma.pickupRequestItem
        .aggregate({
          _sum: { exactWeightKg: true },
          where: {
            pickupRequest: {
              assignedCollectorId: collectorId,
              status: "COMPLETED",
              completedAt: { gte: since },
            },
          },
        })
        .then((r) => Math.round((r._sum.exactWeightKg ?? 0) * 100) / 100);

    const [stockCommitment, todayCollection, thisWeekCollection] = await Promise.all([
      getCollectorStockWithCommitments(collectorId),
      collectedSince(today),
      collectedSince(weekStart),
    ]);
    const totalCurrentStock = stockCommitment.totalPhysicalKg;

    sendData(res, 200, {
      stock: stockCommitment.stock,
      summary: {
        totalCurrentStock,
        availableStock: stockCommitment.totalAvailableKg,
        todayCollection,
        thisWeekCollection,
        pendingHandoverWeight: pendingHandover ? pendingHandover.totalWeightKg : stockCommitment.pendingHandoverKg,
        pendingDealerSaleWeight: stockCommitment.pendingDealerSaleKg,
      },
      hasPendingHandover: !!pendingHandover || stockCommitment.hasPendingHandover,
      hasPendingDealerSale: stockCommitment.hasPendingDealerSale,
    });
  }),
);

// Get handover history (Collector sees own history; Government sees scoped queue when shared)
handoversRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const role = req.user!.role;

    if (role !== "COLLECTOR" && role !== "GOVERNMENT") {
      sendError(res, 403, "FORBIDDEN", "Not authorized to view handovers.");
      return;
    }
    if (role === "GOVERNMENT" && !req.user?.cityCorporation) {
      sendError(res, 403, "NO_CITY_ASSIGNED", "This government account has no city corporation assigned.");
      return;
    }

    const parsedQuery = listHandoversQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      sendValidationError(res, parsedQuery.error);
      return;
    }

    const settings = await getDataSharingSettings();
    if (role === "GOVERNMENT" && !settings.showHandovers) {
      sendError(
        res,
        403,
        "HANDOVERS_DISABLED",
        "Material handover monitoring is currently disabled by the platform administrator.",
      );
      return;
    }

    const cityCorporation = req.user?.cityCorporation ?? null;
    const andClauses: Prisma.HandoverRequestWhereInput[] = [];
    if (role === "COLLECTOR") {
      andClauses.push({ collectorId: req.user!.id });
    } else if (cityCorporation) {
      andClauses.push({ collector: { cityCorporation } });
    }
    if (parsedQuery.data.status === "PENDING") {
      // "Pending" = still in progress (requested → … → received / disputed).
      andClauses.push({ status: { in: OPEN_HANDOVER_STATUSES } });
    } else if (parsedQuery.data.status !== "ALL") {
      andClauses.push({ status: parsedQuery.data.status as HandoverStatus });
    }

    const [handovers, summary] = await Promise.all([
      prisma.handoverRequest.findMany({
        where: andClauses.length > 0 ? { AND: andClauses } : {},
        orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "desc" }],
        ...paginationArgs(parsedQuery.data),
        include: {
          collector: {
            select: {
              id: true,
              fullName: true,
              cityCorporation: true,
              collectorProfile: {
                select: { serviceArea: true },
              },
            },
          },
        },
      }),
      role === "GOVERNMENT" ? getCityHandoverSummary(cityCorporation) : Promise.resolve(null),
    ]);

    const { items, nextCursor } = paginateResults(handovers, parsedQuery.data.limit);

    // Protect collector PII when Collector Details sharing is turned off while Handovers sharing is on.
    const sanitizedItems =
      role === "GOVERNMENT" && !settings.showCollectorDetails
        ? items.map((item) => ({
            ...item,
            collector: {
              id: item.collector.id,
              fullName: null,
              cityCorporation: item.collector.cityCorporation,
              collectorProfile: item.collector.collectorProfile,
            },
          }))
        : items;

    sendData(res, 200, {
      handovers: sanitizedItems,
      nextCursor,
      handoversEnabled: role === "COLLECTOR" ? true : settings.showHandovers,
      collectorDetailsShared: settings.showCollectorDetails,
      ...(summary ? { summary } : {}),
    });
  }),
);

// Submit a new handover request (collector operational flow, never blocked by government sharing toggles)
handoversRouter.post(
  "/",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const collectorId = req.user!.id;

    const collector = await prisma.user.findUnique({
      where: { id: collectorId },
      select: { fullName: true, cityCorporation: true },
    });

    const existing = await prisma.handoverRequest.findFirst({
      where: { collectorId, status: { in: OPEN_HANDOVER_STATUSES } },
    });

    if (existing) {
      sendError(res, 400, "BAD_REQUEST", "You already have a pending handover request.");
      return;
    }

    const stockCommitment = await getCollectorStockWithCommitments(collectorId);
    const availableItems = stockCommitment.stock.filter((s) => s.availableKg > 0.001);

    if (availableItems.length === 0) {
      sendError(
        res,
        400,
        "BAD_REQUEST",
        stockCommitment.pendingDealerSaleKg > 0
          ? `Your stock (${stockCommitment.pendingDealerSaleKg} kg) is currently committed to a pending dealer sale.`
          : "You do not have any uncommitted stock to hand over.",
      );
      return;
    }

    const totalWeightKg = Math.round(availableItems.reduce((acc, s) => acc + s.availableKg, 0) * 100) / 100;

    const handover = await prisma.handoverRequest.create({
      data: {
        collectorId,
        totalWeightKg,
        materials: availableItems.map(({ material, availableKg }) => ({ material, weightKg: availableKg })),
      },
    });

    void invalidateAdminOverviewCache();

    // Notify government users in the same city corporation when handovers are shared
    const settings = await getDataSharingSettings();
    if (settings.showHandovers) {
      const governmentUsers = await prisma.user.findMany({
        where: {
          role: "GOVERNMENT",
          ...(collector?.cityCorporation ? { cityCorporation: collector.cityCorporation } : {}),
        },
        select: { id: true },
      });

      for (const gov of governmentUsers) {
        void createNotification({
          userId: gov.id,
          type: "GENERIC",
          template: {
            kind: "HANDOVER_CREATED",
            totalWeightKg,
            collectorName: settings.showCollectorDetails
              ? collector?.fullName || "Collector"
              : "Collector",
          },
        });
      }
    }

    sendData(res, 201, { handover });
  }),
);

// Government Accept Handover
handoversRouter.post(
  "/:id/accept",
  requireAuth,
  requireRole("GOVERNMENT"),
  requireGovernmentCity,
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    const settings = await getDataSharingSettings();
    if (!settings.showHandovers) {
      sendError(res, 403, "HANDOVERS_DISABLED", "Material handover monitoring is currently disabled.");
      return;
    }

    const handover = await prisma.handoverRequest.findUnique({
      where: { id },
      include: {
        collector: {
          select: {
            cityCorporation: true,
            collectorProfile: { select: { serviceArea: true } },
          },
        },
      },
    });

    if (!handover) {
      sendError(res, 404, "NOT_FOUND", "Handover request not found.");
      return;
    }

    if (
      req.user?.cityCorporation &&
      req.user.cityCorporation !== handover.collector.cityCorporation
    ) {
      sendError(res, 403, "FORBIDDEN", "Not authorized to review this handover request.");
      return;
    }

    if (!isOpenHandover(handover.status)) {
      sendError(res, 400, "BAD_REQUEST", `Handover is already ${handover.status}.`);
      return;
    }

    const parsedBody = verifyReceiptSchema.safeParse(req.body ?? {});
    if (!parsedBody.success) {
      sendValidationError(res, parsedBody.error);
      return;
    }
    const offered = ((handover.materials as { material: string; weightKg: number }[]) ?? []).filter(
      (m) => m && typeof m.weightKg === "number",
    );
    // The receiving officer's scale wins, capped at what was declared (never more than offered).
    const received = parsedBody.data.receivedMaterials
      ? parsedBody.data.receivedMaterials
          .map((r) => {
            const o = offered.find((m) => m.material === r.material);
            return o ? { material: r.material, weightKg: Math.round(Math.min(r.weightKg, o.weightKg) * 100) / 100 } : null;
          })
          .filter((m): m is { material: string; weightKg: number } => m !== null && m.weightKg > 0)
      : offered;
    const receivedWeightKg = Math.round(received.reduce((a, m) => a + m.weightKg, 0) * 100) / 100;

    const updatedHandover = await prisma.$transaction(async (tx) => {
      const { count } = await tx.handoverRequest.updateMany({
        where: { id, status: { in: OPEN_HANDOVER_STATUSES } },
        data: {
          status: HandoverStatus.ACCEPTED,
          reviewedAt: new Date(),
          receivedWeightKg,
          receivedMaterials: received,
          discrepancyNote: parsedBody.data.discrepancyNote ?? null,
          receivingOfficerName: parsedBody.data.receivingOfficerName ?? null,
          ...(parsedBody.data.documentUrls ? { documentUrls: parsedBody.data.documentUrls } : {}),
        },
      });
      if (count === 0) return null;
      await removeFromStock(tx, handover.collectorId, received);
      await recordVerifiedTransferTowardPrograms(
        tx,
        handover.collector.cityCorporation,
        handover.collector.collectorProfile?.serviceArea,
        receivedWeightKg,
      );
      await tx.handoverEvent.create({
        data: { handoverId: id, status: HandoverStatus.ACCEPTED, actorId: req.user!.id, actorRole: req.user!.role, note: parsedBody.data.discrepancyNote ?? null },
      });
      return tx.handoverRequest.findUniqueOrThrow({ where: { id } });
    });
    if (updatedHandover) {
      void recordActorAudit(req.user!, {
        action: "HANDOVER_ACCEPT",
        entityType: "HANDOVER",
        entityId: id,
        metadata: { declaredKg: handover.totalWeightKg, receivedWeightKg },
      });
    }
    if (!updatedHandover) {
      sendError(res, 409, "CONFLICT", "This handover was already reviewed.");
      return;
    }

    void invalidateAdminOverviewCache();

    void createNotification({
      userId: handover.collectorId,
      type: "GENERIC",
      template: {
        kind: "HANDOVER_ACCEPTED",
        totalWeightKg: handover.totalWeightKg,
      },
    });

    sendData(res, 200, { handover: updatedHandover });
  }),
);

// Government Reject Handover
handoversRouter.post(
  "/:id/reject",
  requireAuth,
  requireRole("GOVERNMENT"),
  requireGovernmentCity,
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 500) : "";

    const settings = await getDataSharingSettings();
    if (!settings.showHandovers) {
      sendError(res, 403, "HANDOVERS_DISABLED", "Material handover monitoring is currently disabled.");
      return;
    }

    if (!reason) {
      sendError(res, 400, "BAD_REQUEST", "Rejection reason is required.");
      return;
    }

    const handover = await prisma.handoverRequest.findUnique({
      where: { id },
      include: { collector: { select: { cityCorporation: true } } },
    });

    if (!handover) {
      sendError(res, 404, "NOT_FOUND", "Handover request not found.");
      return;
    }

    if (
      req.user?.cityCorporation &&
      req.user.cityCorporation !== handover.collector.cityCorporation
    ) {
      sendError(res, 403, "FORBIDDEN", "Not authorized to review this handover request.");
      return;
    }

    if (!isOpenHandover(handover.status)) {
      sendError(res, 400, "BAD_REQUEST", `Handover is already ${handover.status}.`);
      return;
    }

    const updatedHandover = await prisma.$transaction(async (tx) => {
      const { count } = await tx.handoverRequest.updateMany({
        where: { id, status: { in: OPEN_HANDOVER_STATUSES } },
        data: {
          status: HandoverStatus.REJECTED,
          rejectionReason: reason,
          reviewedAt: new Date(),
        },
      });
      if (count === 0) return null;
      await tx.handoverEvent.create({
        data: { handoverId: id, status: HandoverStatus.REJECTED, actorId: req.user!.id, actorRole: req.user!.role, note: reason },
      });
      return tx.handoverRequest.findUniqueOrThrow({ where: { id } });
    });
    if (updatedHandover) {
      void recordActorAudit(req.user!, { action: "HANDOVER_REJECT", entityType: "HANDOVER", entityId: id, reason });
    }

    if (!updatedHandover) {
      sendError(res, 409, "CONFLICT", "This handover was already reviewed.");
      return;
    }

    void invalidateAdminOverviewCache();

    void createNotification({
      userId: handover.collectorId,
      type: "GENERIC",
      template: {
        kind: "HANDOVER_REJECTED",
        totalWeightKg: handover.totalWeightKg,
        reason,
      },
    });

    sendData(res, 200, { handover: updatedHandover });
  }),
);

const verifyReceiptSchema = z.object({
  receivedMaterials: z
    .array(z.object({ material: materialKeySchema, weightKg: z.number().min(0).max(100000) }))
    .max(10)
    .optional(),
  discrepancyNote: z.string().trim().max(500).optional(),
  receivingOfficerName: z.string().trim().max(120).optional(),
  documentUrls: z.array(z.string().trim().url().startsWith("https://").max(500)).max(5).optional(),
});

async function loadGovHandover(req: Request, res: Response) {
  const settings = await getDataSharingSettings();
  if (!settings.showHandovers) {
    sendError(res, 403, "HANDOVERS_DISABLED", "Material handover monitoring is currently disabled.");
    return null;
  }
  const handover = await prisma.handoverRequest.findUnique({
    where: { id: req.params.id },
    include: {
      collector: { select: { fullName: true, phone: true, cityCorporation: true, collectorProfile: { select: { serviceArea: true } } } },
      facility: true,
      program: { select: { id: true, title: true } },
      events: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!handover || handover.collector.cityCorporation !== req.user!.cityCorporation) {
    sendError(res, 404, "NOT_FOUND", "Handover request not found.");
    return null;
  }
  return handover;
}

// Government: full handover record with its transfer history (audit trail).
handoversRouter.get(
  "/:id",
  requireAuth,
  requireRole("GOVERNMENT"),
  requireGovernmentCity,
  asyncHandler(async (req: Request, res: Response) => {
    const handover = await loadGovHandover(req, res);
    if (!handover) return;
    // Same rule as the list: no collector name or phone unless the admin shares collector details.
    const settings = await getDataSharingSettings();
    const collector = settings.showCollectorDetails
      ? handover.collector
      : { ...handover.collector, fullName: null, phone: null };
    sendData(res, 200, { handover: { ...handover, collector } });
  }),
);

const statusUpdateSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "AUTHORIZED", "SCHEDULED", "IN_TRANSIT", "RECEIVED", "DISPUTED", "CLOSED"]),
  note: z.string().trim().max(500).optional(),
  facilityId: z.string().trim().max(64).nullable().optional(),
  programId: z.string().trim().max(64).nullable().optional(),
  scheduledFor: z.string().datetime().optional(),
  discrepancyNote: z.string().trim().max(500).optional(),
  receivingOfficerName: z.string().trim().max(120).optional(),
  documentUrls: z.array(z.string().trim().url().startsWith("https://").max(500)).max(5).optional(),
});

// Government: move a handover through review → authorised → scheduled → in transit → received (or disputed/closed).
handoversRouter.patch(
  "/:id/status",
  requireAuth,
  requireRole("GOVERNMENT"),
  requireGovernmentCity,
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = statusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const handover = await loadGovHandover(req, res);
    if (!handover) return;
    const { status, note, facilityId, programId, scheduledFor, ...extra } = parsed.data;
    if (!canMoveHandover(handover.status, status)) {
      sendError(res, 409, "INVALID_TRANSITION", `Cannot move a ${handover.status} handover to ${status}.`, {
        from: handover.status,
        to: status,
      });
      return;
    }
    if (status === "SCHEDULED" && !scheduledFor && !handover.scheduledFor) {
      sendError(res, 400, "VALIDATION_REQUIRED", "Choose a delivery date.", { field: "scheduledFor" });
      return;
    }
    if (facilityId) {
      const facility = await prisma.governmentFacility.findFirst({
        where: { id: facilityId, cityCorporation: req.user!.cityCorporation!, isActive: true },
        select: { id: true },
      });
      if (!facility) {
        sendError(res, 400, "FACILITY_NOT_FOUND", "Choose an active facility in your city.");
        return;
      }
    }
    if (programId) {
      const program = await prisma.governmentProgram.findFirst({
        where: { id: programId, OR: [{ cityCorporation: req.user!.cityCorporation! }, { cityCorporation: null }] },
        select: { id: true },
      });
      if (!program) {
        sendError(res, 400, "PROGRAM_NOT_FOUND", "Choose a programme in your city.");
        return;
      }
    }
    const updated = await prisma.$transaction(async (tx) => {
      const { count } = await tx.handoverRequest.updateMany({
        where: { id: handover.id, status: handover.status },
        data: {
          status,
          ...(facilityId !== undefined ? { facilityId } : {}),
          ...(programId !== undefined ? { programId } : {}),
          ...(scheduledFor ? { scheduledFor: new Date(scheduledFor) } : {}),
          ...(extra.discrepancyNote !== undefined ? { discrepancyNote: extra.discrepancyNote } : {}),
          ...(extra.receivingOfficerName !== undefined ? { receivingOfficerName: extra.receivingOfficerName } : {}),
          ...(extra.documentUrls ? { documentUrls: extra.documentUrls } : {}),
        },
      });
      if (count === 0) return null;
      await tx.handoverEvent.create({
        data: { handoverId: handover.id, status, actorId: req.user!.id, actorRole: req.user!.role, note: note ?? null },
      });
      return tx.handoverRequest.findUniqueOrThrow({ where: { id: handover.id } });
    });
    if (!updated) {
      sendError(res, 409, "CONFLICT", "This handover changed meanwhile. Reload and try again.");
      return;
    }
    void recordActorAudit(req.user!, {
      action: "HANDOVER_STATUS_CHANGE",
      entityType: "HANDOVER",
      entityId: handover.id,
      reason: note ?? null,
      metadata: { from: handover.status, to: status },
    });
    void invalidateAdminOverviewCache();
    void createNotification({
      userId: handover.collectorId,
      type: "GENERIC",
      title: "Handover update",
      message: `Your ${handover.totalWeightKg} kg handover is now ${status.replace("_", " ").toLowerCase()}${scheduledFor ? ` (delivery ${new Date(scheduledFor).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" })})` : ""}.`,
      url: "/collector/stock",
    });
    sendData(res, 200, { handover: updated });
  }),
);

