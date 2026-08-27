import { Router, type Request, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendError } from "../lib/apiResponse";
import { createNotification } from "../lib/notifications";
import { HandoverStatus } from "@prisma/client";

export const handoversRouter = Router();

// Get collector stock & summary
handoversRouter.get(
  "/stock",
  requireAuth,
  requireRole("COLLECTOR"),
  asyncHandler(async (req: Request, res: Response) => {
    const collectorId = req.user!.id;

    const stock = await prisma.collectorStock.findMany({
      where: { collectorId, weightKg: { gt: 0 } },
    });

    const pendingHandover = await prisma.handoverRequest.findFirst({
      where: { collectorId, status: HandoverStatus.PENDING },
    });

    // We can calculate total from stock array
    const totalCurrentStock = stock.reduce((acc, s) => acc + s.weightKg, 0);

    // Get today and this week's collection weights for summary
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Start of week (Sunday)

    const collectionHistory = await prisma.pickupRequest.findMany({
      where: {
        assignedCollectorId: collectorId,
        status: "COMPLETED",
      },
      include: { items: true, requester: { select: { fullName: true } } },
      orderBy: { updatedAt: "desc" },
    });

    let todayCollection = 0;
    let thisWeekCollection = 0;

    for (const pickup of collectionHistory) {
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
      collectionHistory,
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

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const whereClause: any = {};
    if (role === "COLLECTOR") {
      whereClause.collectorId = req.user!.id;
    } else if (role === "GOVERNMENT") {
      // Government sees pending requests first, or all history
      // Client can pass query params, but default to all
    }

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

    sendData(res, 200, { handovers });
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

    const collector = await prisma.user.findUnique({
      where: { id: collectorId },
      select: { fullName: true },
    });

    // Check for existing pending request
    const existing = await prisma.handoverRequest.findFirst({
      where: { collectorId, status: HandoverStatus.PENDING },
    });

    if (existing) {
      sendError(res, 400, "BAD_REQUEST", "You already have a pending handover request.");
      return;
    }

    const stock = await prisma.collectorStock.findMany({
      where: { collectorId, weightKg: { gt: 0 } },
    });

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

    // Notify government users
    const governmentUsers = await prisma.user.findMany({
      where: { role: "GOVERNMENT" },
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

    const handover = await prisma.handoverRequest.findUnique({
      where: { id },
    });

    if (!handover) {
      sendError(res, 404, "NOT_FOUND", "Handover request not found.");
      return;
    }

    if (handover.status !== HandoverStatus.PENDING) {
      sendError(res, 400, "BAD_REQUEST", `Handover is already ${handover.status}.`);
      return;
    }

    const updatedHandover = await prisma.$transaction(async (tx) => {
      // 1. Update Handover status
      const updated = await tx.handoverRequest.update({
        where: { id },
        data: { status: HandoverStatus.ACCEPTED, reviewedAt: new Date() },
      });

      // 2. Decrement stock
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const materials = updated.materials as any[];
      for (const mat of materials) {
        await tx.collectorStock.update({
          where: { collectorId_material: { collectorId: handover.collectorId, material: mat.material } },
          data: { weightKg: { decrement: mat.weightKg } },
        });
      }

      return updated;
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

    if (!reason || typeof reason !== "string" || reason.trim() === "") {
      sendError(res, 400, "BAD_REQUEST", "Rejection reason is required.");
      return;
    }

    const handover = await prisma.handoverRequest.findUnique({
      where: { id },
    });

    if (!handover) {
      sendError(res, 404, "NOT_FOUND", "Handover request not found.");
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
