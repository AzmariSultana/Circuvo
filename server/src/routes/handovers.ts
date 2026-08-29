import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendError } from "../lib/apiResponse";
import { createNotification } from "../lib/notifications";
import { HandoverStatus } from "@prisma/client";
import { getDataSharingSettings } from "../lib/dataSharingSettings";

export const handoversRouter = Router();

export async function getDynamicCollectorStock(collectorId: string) {
  const completedPickups = await prisma.pickupRequest.findMany({
    where: { assignedCollectorId: collectorId, status: "COMPLETED" },
    include: { items: true },
  });

  const acceptedHandovers = await prisma.handoverRequest.findMany({
    where: { collectorId, status: HandoverStatus.ACCEPTED },
  });

  const stockMap = new Map<string, number>();

  for (const pickup of completedPickups) {
    for (const item of pickup.items) {
      if (item.exactWeightKg) {
        const current = stockMap.get(item.category) || 0;
        stockMap.set(item.category, current + item.exactWeightKg);
      }
    }
  }

  for (const handover of acceptedHandovers) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const materials = handover.materials as any[];
    if (materials && Array.isArray(materials)) {
      for (const mat of materials) {
        if (mat.material && typeof mat.weightKg === "number") {
          const current = stockMap.get(mat.material) || 0;
          stockMap.set(mat.material, current - mat.weightKg);
        }
      }
    }
  }

  const stock = [];
  let idCounter = 1;
  for (const [material, weightKg] of stockMap.entries()) {
    if (weightKg > 0.001) {
      stock.push({ id: `dyn_${idCounter++}`, material, weightKg: Math.round(weightKg * 100) / 100 });
    }
  }
  return { stock, completedPickups };
}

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

    const { stock, completedPickups } = await getDynamicCollectorStock(collectorId);
    const totalCurrentStock = stock.reduce((acc, s) => acc + s.weightKg, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Start of week (Sunday)

    let todayCollection = 0;
    let thisWeekCollection = 0;

    for (const pickup of completedPickups) {
      const isToday = pickup.updatedAt >= today;
      const isThisWeek = pickup.updatedAt >= weekStart;
      for (const item of pickup.items) {
        if (item.exactWeightKg) {
          if (isThisWeek) thisWeekCollection += item.exactWeightKg;
          if (isToday) todayCollection += item.exactWeightKg;
        }
      }
    }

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

    const { stock } = await getDynamicCollectorStock(collectorId);

    if (stock.length === 0) {
      sendError(res, 400, "BAD_REQUEST", "You do not have any stock to hand over.");
      return;
    }

    const totalWeightKg = stock.reduce((acc, s) => acc + s.weightKg, 0);

    const handover = await prisma.handoverRequest.create({
      data: {
        collectorId,
        totalWeightKg,
        materials: stock,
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

    if (
      req.user?.cityCorporation &&
      handover.collector.cityCorporation &&
      req.user.cityCorporation !== handover.collector.cityCorporation
    ) {
      sendError(res, 403, "FORBIDDEN", "Not authorized to review this handover request.");
      return;
    }

    if (handover.status !== HandoverStatus.PENDING) {
      sendError(res, 400, "BAD_REQUEST", `Handover is already ${handover.status}.`);
      return;
    }

    const updatedHandover = await prisma.handoverRequest.update({
      where: { id },
      data: { status: HandoverStatus.ACCEPTED, reviewedAt: new Date() },
    });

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
    const { reason } = req.body;

    const { showCollectorDetails } = await getDataSharingSettings();
    if (!showCollectorDetails) {
      sendError(res, 403, "HANDOVERS_DISABLED", "Handovers are currently disabled.");
      return;
    }

    if (!reason || typeof reason !== "string" || reason.trim() === "") {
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
      handover.collector.cityCorporation &&
      req.user.cityCorporation !== handover.collector.cityCorporation
    ) {
      sendError(res, 403, "FORBIDDEN", "Not authorized to review this handover request.");
      return;
    }

    if (handover.status !== HandoverStatus.PENDING) {
      sendError(res, 400, "BAD_REQUEST", `Handover is already ${handover.status}.`);
      return;
    }

    const updatedHandover = await prisma.handoverRequest.update({
      where: { id },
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
