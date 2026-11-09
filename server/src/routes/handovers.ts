import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendError } from "../lib/apiResponse";
import { createNotification } from "../lib/notifications";
import { HandoverStatus, type WasteCategory } from "@prisma/client";
import { getCollectorStock, removeFromStock } from "../lib/collectorStock";
import { startOfTodayInDhaka } from "../lib/dhakaTime";
import { getDataSharingSettings } from "../lib/dataSharingSettings";

export const handoversRouter = Router();

// Get collector stock & summary
handoversRouter.get(
  "/stock",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req: Request, res: Response) => {
    const collectorId = req.user!.id;

    const pendingHandover = await prisma.handoverRequest.findFirst({
      where: { collectorId, status: HandoverStatus.PENDING },
    });

    // Stock is maintained incrementally (lib/collectorStock); collection totals
    // are two indexed SUMs — no replay of the collector's whole history.
    const today = startOfTodayInDhaka();
    const dhakaWeekday = new Date(today.getTime() + 6 * 60 * 60 * 1000).getUTCDay(); // 0 = Sunday
    const weekStart = new Date(today.getTime() - dhakaWeekday * 24 * 60 * 60 * 1000);
    const collectedSince = (since: Date) =>
      prisma.pickupRequestItem
        .aggregate({
          _sum: { exactWeightKg: true },
          where: { pickupRequest: { assignedCollectorId: collectorId, status: "COMPLETED", completedAt: { gte: since } } },
        })
        .then((r) => Math.round((r._sum.exactWeightKg ?? 0) * 100) / 100);

    const [stock, todayCollection, thisWeekCollection] = await Promise.all([
      getCollectorStock(collectorId),
      collectedSince(today),
      collectedSince(weekStart),
    ]);
    const totalCurrentStock = Math.round(stock.reduce((acc, s) => acc + s.weightKg, 0) * 100) / 100;

    sendData(res, 200, {
      stock,
      summary: {
        totalCurrentStock,
        todayCollection,
        thisWeekCollection,
        pendingHandoverWeight: pendingHandover ? pendingHandover.totalWeightKg : 0,
      },
      hasPendingHandover: !!pendingHandover,
    });
  }),
);

// Get handover history (For both Collector and Government)
handoversRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const role = req.user!.role;
    
    // Check if user is either collector or government
    if (role !== "COLLECTOR" && role !== "GOVERNMENT") {
      sendError(res, 403, "FORBIDDEN", "Not authorized to view handovers.");
      return;
    }

    const { showCollectorDetails } = await getDataSharingSettings();

    // Government's whole view of collector handovers is gated together with
    // every other collector-identifying surface — see GovernmentDataSharingSettings.
    if (role === "GOVERNMENT" && !showCollectorDetails) {
      sendError(res, 403, "COLLECTOR_DETAILS_DISABLED", "Collector details are currently disabled by the admin.");
      return;
    }

    const cityCorporation = req.user?.cityCorporation;
    const whereClause =
      role === "COLLECTOR"
        ? { collectorId: req.user!.id }
        : cityCorporation
          ? { collector: { cityCorporation } }
          : {};

    const handovers = await prisma.handoverRequest.findMany({
      where: whereClause,
      orderBy: [
        { status: 'asc' }, // PENDING first
        { createdAt: 'desc' }
      ],
      take: 200,
      include: {
        collector: {
          select: {
            id: true,
            fullName: true,
            collectorProfile: {
              select: { serviceArea: true }
            }
          }
        }
      }
    });

    sendData(res, 200, { handovers, handoversEnabled: showCollectorDetails });
  }),
);

// Submit a new handover request
handoversRouter.post(
  "/",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const collectorId = req.user!.id;

    const { showCollectorDetails } = await getDataSharingSettings();
    if (!showCollectorDetails) {
      sendError(res, 403, "HANDOVERS_DISABLED", "Handover requests are currently disabled.");
      return;
    }

    const collector = await prisma.user.findUnique({
      where: { id: collectorId },
      select: { fullName: true, cityCorporation: true },
    });

    // Check for existing pending request
    const existing = await prisma.handoverRequest.findFirst({
      where: { collectorId, status: HandoverStatus.PENDING },
    });

    if (existing) {
      sendError(res, 400, "BAD_REQUEST", "You already have a pending handover request.");
      return;
    }

    const stock = await getCollectorStock(collectorId);

    if (stock.length === 0) {
      sendError(res, 400, "BAD_REQUEST", "You do not have any stock to hand over.");
      return;
    }

    const totalWeightKg = stock.reduce((acc, s) => acc + s.weightKg, 0);

    const handover = await prisma.handoverRequest.create({
      data: {
        collectorId,
        totalWeightKg,
        materials: stock.map(({ material, weightKg }) => ({ material, weightKg })),
      },
    });

    // Notify government users in the same city corporation as the collector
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
        title: "New Handover Request",
        message: `A new handover request of ${totalWeightKg.toFixed(2)}kg has been submitted by ${collector?.fullName || "a collector"}.`,
      });
    }

    sendData(res, 201, { handover });
  }),
);

// Government Accept Handover
handoversRouter.post(
  "/:id/accept",
  requireAuth,
  requireRole("GOVERNMENT"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;

    const { showCollectorDetails } = await getDataSharingSettings();
    if (!showCollectorDetails) {
      sendError(res, 403, "HANDOVERS_DISABLED", "Handovers are currently disabled.");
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

    if (req.user?.cityCorporation !== handover.collector.cityCorporation) {
      sendError(res, 403, "FORBIDDEN", "Not authorized to review this handover request.");
      return;
    }

    if (handover.status !== HandoverStatus.PENDING) {
      sendError(res, 400, "BAD_REQUEST", `Handover is already ${handover.status}.`);
      return;
    }

    // Accept exactly once (two officers can click at the same time) and move
    // the material out of the collector's stock in the same transaction.
    const updatedHandover = await prisma.$transaction(async (tx) => {
      const { count } = await tx.handoverRequest.updateMany({
        where: { id, status: HandoverStatus.PENDING },
        data: { status: HandoverStatus.ACCEPTED, reviewedAt: new Date() },
      });
      if (count === 0) return null;
      const materials = (handover.materials as { material: WasteCategory; weightKg: number }[]) ?? [];
      await removeFromStock(tx, handover.collectorId, materials.filter((m) => m && typeof m.weightKg === "number"));
      return tx.handoverRequest.findUniqueOrThrow({ where: { id } });
    });
    if (!updatedHandover) {
      sendError(res, 409, "CONFLICT", "This handover was already reviewed.");
      return;
    }

    void createNotification({
      userId: handover.collectorId,
      type: "GENERIC",
      title: "Handover Accepted",
      message: `Your handover request of ${handover.totalWeightKg.toFixed(2)}kg was accepted by the government.`,
    });

    sendData(res, 200, { handover: updatedHandover });
  }),
);

// Government Reject Handover
handoversRouter.post(
  "/:id/reject",
  requireAuth,
  requireRole("GOVERNMENT"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 500) : "";

    const { showCollectorDetails } = await getDataSharingSettings();
    if (!showCollectorDetails) {
      sendError(res, 403, "HANDOVERS_DISABLED", "Handovers are currently disabled.");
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

    if (req.user?.cityCorporation !== handover.collector.cityCorporation) {
      sendError(res, 403, "FORBIDDEN", "Not authorized to review this handover request.");
      return;
    }

    if (handover.status !== HandoverStatus.PENDING) {
      sendError(res, 400, "BAD_REQUEST", `Handover is already ${handover.status}.`);
      return;
    }

    const updatedHandover = await prisma.handoverRequest.update({
      where: { id, status: HandoverStatus.PENDING },
      data: {
        status: HandoverStatus.REJECTED,
        rejectionReason: reason,
        reviewedAt: new Date(),
      },
    });

    void createNotification({
      userId: handover.collectorId,
      type: "GENERIC",
      title: "Handover Rejected",
      message: `Your handover request of ${handover.totalWeightKg.toFixed(2)}kg was rejected. Reason: ${reason}`,
    });

    sendData(res, 200, { handover: updatedHandover });
  }),
);
