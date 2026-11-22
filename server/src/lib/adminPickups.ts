import { OfferStatus, PaymentStatus, PickupStatus, Prisma, WasteAnalysisReviewStatus } from "@prisma/client";
import { z } from "zod";
import { getAdminAuditLogs, recordAdminAudit, type AdminAuditAction } from "./adminAudit";
import { invalidateAdminOverviewCache, OVERVIEW_CITIES, type OverviewCity } from "./adminOverview";
import { parseAdminSearchQuery, parseDhakaDateBounds } from "./adminSearch";
import { DAY_MS, startOfTodayInDhaka } from "./dhakaTime";
import { logger } from "./logger";
import { createNotification } from "./notifications";
import { paginateResults, paginationArgs, paginationQuerySchema } from "./pagination";
import { prisma } from "./prisma";
import { removePickupFromActiveRoute } from "./routeService";
import { emitToRoom } from "../realtime/emitToRoom";
import { JOB_ASSIGNED_EVENT, PICKUP_STATUS_EVENT } from "../realtime/events";
import { getIO, userRoomName } from "../realtime/socket";

export const ACTIVE_PICKUP_STATUSES: readonly PickupStatus[] = [
  PickupStatus.PENDING,
  PickupStatus.ASSIGNED,
  PickupStatus.EN_ROUTE,
  PickupStatus.ARRIVED,
  PickupStatus.VERIFYING_WEIGHTS,
];

export const ADMIN_PICKUP_ATTENTION_PRESETS = ["waitingNoOffer24h", "pastDateIncomplete"] as const;
export type AdminPickupAttentionPreset = (typeof ADMIN_PICKUP_ATTENTION_PRESETS)[number];

export const ADMIN_PICKUP_ACTIONS = ["CANCEL", "REOPEN", "UNASSIGN"] as const;
export type AdminPickupAction = (typeof ADMIN_PICKUP_ACTIONS)[number];

export const adminPickupsQuerySchema = paginationQuerySchema.extend({
  limit: z.coerce.number().min(1).max(100).default(30),
  search: z.string().trim().max(120).optional(),
  status: z.nativeEnum(PickupStatus).optional(),
  city: z.enum(OVERVIEW_CITIES).default("ALL"),
  attention: z.enum(ADMIN_PICKUP_ATTENTION_PRESETS).optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
});
export type AdminPickupsQuery = z.infer<typeof adminPickupsQuerySchema>;

export const adminPickupActionSchema = z.object({
  action: z.enum(ADMIN_PICKUP_ACTIONS),
  reason: z.string().trim().max(500).optional(),
});
export type AdminPickupActionInput = z.infer<typeof adminPickupActionSchema>;

export function canPerformAdminPickupAction(params: {
  status: PickupStatus;
  assignedCollectorId: string | null;
  hasCompletedPayment: boolean;
  action: AdminPickupAction;
}): { allowed: true } | { allowed: false; code: string; message: string } {
  const { status, assignedCollectorId, hasCompletedPayment, action } = params;

  if (hasCompletedPayment) {
    return {
      allowed: false,
      code: "INVALID_STATE",
      message: "Completed payment already exists for this pickup.",
    };
  }

  if (action === "CANCEL") {
    if (status === PickupStatus.COMPLETED || status === PickupStatus.CANCELLED) {
      return {
        allowed: false,
        code: "INVALID_STATE",
        message: `Cannot cancel a pickup that is already ${status.toLowerCase()}.`,
      };
    }
    return { allowed: true };
  }

  if (action === "UNASSIGN") {
    if (
      status === PickupStatus.PENDING ||
      status === PickupStatus.COMPLETED ||
      status === PickupStatus.CANCELLED ||
      !assignedCollectorId
    ) {
      return {
        allowed: false,
        code: "INVALID_STATE",
        message: "Only an in-progress pickup with an assigned collector can be unassigned.",
      };
    }
    return { allowed: true };
  }

  // REOPEN
  if (status !== PickupStatus.CANCELLED) {
    return {
      allowed: false,
      code: "INVALID_STATE",
      message: "Only a cancelled pickup can be re-opened.",
    };
  }
  return { allowed: true };
}

function buildCityFilter(city: OverviewCity): Prisma.PickupRequestWhereInput | null {
  if (city === "ALL") return null;
  if (city === "NONE") return { cityCorporation: null, requester: { cityCorporation: null }, OR: [{ assignedCollectorId: null }, { assignedCollector: { cityCorporation: null } }] };
  return {
    // The pickup's own city corporation; older pickups without one fall back to the household's, then the collector's.
    OR: [
      { cityCorporation: city },
      { cityCorporation: null, requester: { cityCorporation: city } },
      { cityCorporation: null, requester: { cityCorporation: null }, assignedCollector: { cityCorporation: city } },
    ],
  };
}

async function resolveSearchFilter(search: string): Promise<Prisma.PickupRequestWhereInput | null> {
  const parsed = parseAdminSearchQuery(search);
  if (!parsed.raw) return null;

  const orClauses: Prisma.PickupRequestWhereInput[] = [];

  if (parsed.exactId) {
    orClauses.push({ id: parsed.exactId });
  } else if (parsed.shortOrderCode) {
    // Hits functional B-tree index "PickupRequest_orderCode_idx" on UPPER(RIGHT("id", 6)).
    const matches = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM "PickupRequest"
      WHERE UPPER(RIGHT("id", 6)) = ${parsed.shortOrderCode}
      LIMIT 25
    `;
    if (matches.length > 0) {
      orClauses.push({ id: { in: matches.map((m) => m.id) } });
    }
  }

  if (parsed.phoneVariants.length > 0) {
    const phoneOr = parsed.phoneVariants.map((prefix) => ({ phone: { startsWith: prefix } }));
    orClauses.push({ requester: { OR: phoneOr } });
    orClauses.push({ assignedCollector: { OR: phoneOr } });
  }

  if (parsed.textQuery) {
    const q = parsed.textQuery;
    orClauses.push({ requester: { fullName: { contains: q, mode: "insensitive" } } });
    orClauses.push({ requester: { email: { contains: q, mode: "insensitive" } } });
    orClauses.push({ assignedCollector: { fullName: { contains: q, mode: "insensitive" } } });
    orClauses.push({ assignedCollector: { email: { contains: q, mode: "insensitive" } } });
  }

  if (orClauses.length === 0) {
    // Valid strict code query (#XXXXXX) with zero matching rows
    return { id: "__no_matching_pickup__" };
  }

  return { OR: orClauses };
}

export async function listAdminPickups(query: AdminPickupsQuery) {
  const dateBounds = parseDhakaDateBounds(query.dateFrom, query.dateTo);
  if (dateBounds.invalid) {
    return { ok: false as const, status: 400, code: "VALIDATION_ERROR", message: "Invalid date range filter." };
  }

  const nowMs = Date.now();
  const cutoff24h = new Date(nowMs - DAY_MS);
  const todayStart = startOfTodayInDhaka(nowMs);

  const andClauses: Prisma.PickupRequestWhereInput[] = [];

  if (query.status) {
    andClauses.push({ status: query.status });
  }

  const cityFilter = buildCityFilter(query.city);
  if (cityFilter) {
    andClauses.push(cityFilter);
  }

  if (dateBounds.gte || dateBounds.lt) {
    andClauses.push({
      pickupDate: {
        ...(dateBounds.gte ? { gte: dateBounds.gte } : {}),
        ...(dateBounds.lt ? { lt: dateBounds.lt } : {}),
      },
    });
  }

  if (query.attention === "waitingNoOffer24h") {
    andClauses.push({
      status: PickupStatus.PENDING,
      createdAt: { lte: cutoff24h },
      offers: { none: { status: { not: OfferStatus.WITHDRAWN } } },
    });
  } else if (query.attention === "pastDateIncomplete") {
    andClauses.push({
      status: { in: [...ACTIVE_PICKUP_STATUSES] },
      pickupDate: { lt: todayStart },
    });
  }

  if (query.search) {
    const searchFilter = await resolveSearchFilter(query.search);
    if (searchFilter) andClauses.push(searchFilter);
  }

  const where: Prisma.PickupRequestWhereInput = andClauses.length > 0 ? { AND: andClauses } : {};

  const rows = await prisma.pickupRequest.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...paginationArgs(query),
    select: {
      id: true,
      status: true,
      pickupDate: true,
      createdAt: true,
      updatedAt: true,
      completedAt: true,
      stoppedAt: true,
      placedByAdminId: true,
      serviceArea: true,
      pickupFormattedAddress: true,
      requester: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          email: true,
          cityCorporation: true,
          isBanned: true,
        },
      },
      assignedCollector: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          cityCorporation: true,
          isBanned: true,
          collectorProfile: {
            select: {
              vehicleType: true,
              verificationStatus: true,
            },
          },
        },
      },
      items: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          category: true,
          materialKey: true,
          quantity: true,
          quantityUnit: true,
          exactWeightKg: true,
        },
      },
      weightRecord: {
        select: {
          estimatedMinKg: true,
          estimatedMaxKg: true,
          exactWeightKg: true,
          rejectionCount: true,
          lastRejectedAt: true,
        },
      },
      offers: {
        where: { status: { not: OfferStatus.WITHDRAWN } },
        select: { id: true, status: true },
      },
      payments: {
        take: 1,
        select: {
          id: true,
          amount: true,
          paymentMethod: true,
          status: true,
          cashDisputedAt: true,
          cashRejectionCount: true,
        },
      },
      _count: {
        select: {
          complaints: true,
          stopEvents: true,
        },
      },
    },
  });

  const { items, nextCursor } = paginateResults(rows, query.limit);

  const formatted = items.map((row) => {
    const payment = row.payments[0] ?? null;
    const activeOfferCount = row.offers.length;
    const isActiveStatus = (ACTIVE_PICKUP_STATUSES as readonly PickupStatus[]).includes(row.status);
    const waitingNoOffer24h =
      row.status === PickupStatus.PENDING &&
      row.createdAt.getTime() <= cutoff24h.getTime() &&
      activeOfferCount === 0;
    const pastDateIncomplete = isActiveStatus && row.pickupDate.getTime() < todayStart.getTime();

    return {
      id: row.id,
      status: row.status,
      pickupDate: row.pickupDate,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      completedAt: row.completedAt,
      stoppedAt: row.stoppedAt,
      isPhoneOrder: !!row.placedByAdminId,
      serviceArea: row.serviceArea,
      pickupFormattedAddress: row.pickupFormattedAddress,
      requester: row.requester,
      assignedCollector: row.assignedCollector
        ? {
            id: row.assignedCollector.id,
            fullName: row.assignedCollector.fullName,
            phone: row.assignedCollector.phone,
            cityCorporation: row.assignedCollector.cityCorporation,
            isBanned: row.assignedCollector.isBanned,
            vehicleType: row.assignedCollector.collectorProfile?.vehicleType ?? null,
            verificationStatus: row.assignedCollector.collectorProfile?.verificationStatus ?? null,
          }
        : null,
      items: row.items,
      weightRecord: row.weightRecord,
      activeOfferCount,
      complaintCount: row._count.complaints,
      stopEventCount: row._count.stopEvents,
      payment,
      attentionFlags: {
        waitingNoOffer24h,
        pastDateIncomplete,
        cashDisputed: Boolean(payment?.cashDisputedAt),
        weightDisputed: (row.weightRecord?.rejectionCount ?? 0) >= 2,
        stoppedByCollector: Boolean(row.stoppedAt),
      },
    };
  });

  return { ok: true as const, items: formatted, nextCursor };
}

export async function getAdminPickupDetail(id: string) {
  const [pickup, auditLogs] = await Promise.all([
    prisma.pickupRequest.findUnique({
      where: { id },
      include: {
        requester: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            avatarUrl: true,
            formattedAddress: true,
            cityCorporation: true,
            isBanned: true,
            createdAt: true,
          },
        },
        assignedCollector: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            avatarUrl: true,
            cityCorporation: true,
            isBanned: true,
            collectorProfile: {
              select: {
                vehicleType: true,
                vehicleNumber: true,
                serviceArea: true,
                verificationStatus: true,
                averageRating: true,
                totalRatings: true,
              },
            },
          },
        },
        items: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            category: true,
            materialKey: true,
            quantity: true,
            quantityUnit: true,
            exactWeightKg: true,
          },
        },
        weightRecord: {
          select: {
            id: true,
            estimatedMinKg: true,
            estimatedMaxKg: true,
            exactWeightKg: true,
            loggedAt: true,
            rejectionCount: true,
            lastRejectionReason: true,
            lastRejectedAt: true,
          },
        },
        offers: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            bidAmount: true,
            bidAmountsPerKg: true,
            message: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            collector: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                avatarUrl: true,
                collectorProfile: {
                  select: {
                    vehicleType: true,
                    averageRating: true,
                    totalRatings: true,
                  },
                },
              },
            },
          },
        },
        trackingEvents: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            status: true,
            createdAt: true,
          },
        },
        stopEvents: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            reason: true,
            customReason: true,
            createdAt: true,
            collector: {
              select: {
                id: true,
                fullName: true,
              },
            },
          },
        },
        payments: {
          take: 1,
          select: {
            id: true,
            amount: true,
            paymentMethod: true,
            status: true,
            transactionId: true,
            cashDisputedAt: true,
            cashRejectionCount: true,
            createdAt: true,
            updatedAt: true,
          },
        },
        complaints: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            description: true,
            status: true,
            resolutionNotes: true,
            resolvedAt: true,
            targetReply: true,
            targetRepliedAt: true,
            createdAt: true,
            complainant: { select: { id: true, fullName: true, role: true } },
            againstUser: { select: { id: true, fullName: true, role: true } },
          },
        },
        rating: {
          select: {
            id: true,
            score: true,
            comment: true,
            createdAt: true,
          },
        },
        wasteAnalysisReport: {
          select: {
            id: true,
            objectType: true,
            suggestedCategory: true,
            confidence: true,
            aiSummary: true,
            needsAdminReview: true,
            reviewStatus: true,
            photoUrls: true,
          },
        },
      },
    }),
    getAdminAuditLogs("PICKUP", id, 30),
  ]);

  if (!pickup) return null;

  // Phone orders: who in the call center took the call.
  const placedBy = pickup.placedByAdminId
    ? await prisma.user.findUnique({ where: { id: pickup.placedByAdminId }, select: { id: true, fullName: true } })
    : null;
  const { payments, wasteAnalysisReport, photoUrls, ...rest } = pickup;
  const resolvedPhotos =
    wasteAnalysisReport?.photoUrls?.length ? wasteAnalysisReport.photoUrls : photoUrls ?? [];

  return {
    ...rest,
    placedBy,
    photoUrls: resolvedPhotos,
    payment: payments[0] ?? null,
    wasteAnalysisReport: wasteAnalysisReport
      ? {
          id: wasteAnalysisReport.id,
          objectType: wasteAnalysisReport.objectType,
          suggestedCategory: wasteAnalysisReport.suggestedCategory,
          confidence: wasteAnalysisReport.confidence,
          aiSummary: wasteAnalysisReport.aiSummary,
          needsAdminReview: wasteAnalysisReport.needsAdminReview,
          reviewStatus: wasteAnalysisReport.reviewStatus,
        }
      : null,
    auditLogs,
  };
}

export async function performAdminPickupAction(
  pickupId: string,
  adminId: string,
  input: AdminPickupActionInput,
) {
  const existing = await prisma.pickupRequest.findUnique({
    where: { id: pickupId },
    include: {
      requester: { select: { id: true, email: true, isBanned: true } },
      payments: { select: { id: true, status: true } },
      offers: {
        where: { status: { in: [OfferStatus.PENDING, OfferStatus.ACCEPTED] } },
        select: { id: true, collectorId: true, status: true },
      },
    },
  });

  if (!existing) {
    return { ok: false as const, status: 404, code: "NOT_FOUND", message: "Pickup not found." };
  }

  const hasCompletedPayment = existing.payments.some((p) => p.status === PaymentStatus.COMPLETED);
  const eligibility = canPerformAdminPickupAction({
    status: existing.status,
    assignedCollectorId: existing.assignedCollectorId,
    hasCompletedPayment,
    action: input.action,
  });
  if (!eligibility.allowed) {
    return { ok: false as const, status: 409, code: eligibility.code, message: eligibility.message };
  }

  if (input.action === "REOPEN") {
    if (existing.requester.isBanned || existing.requester.email?.endsWith("@deleted.circuvo.invalid")) {
      return {
        ok: false as const,
        status: 409,
        code: "ACCOUNT_UNAVAILABLE",
        message: "Cannot re-open a pickup for a banned or deleted household account.",
      };
    }
  }

  const auditActionMap: Record<AdminPickupAction, AdminAuditAction> = {
    CANCEL: "PICKUP_CANCEL",
    REOPEN: "PICKUP_REOPEN",
    UNASSIGN: "PICKUP_UNASSIGN",
  };

  const todayStart = startOfTodayInDhaka();
  const needsDateBump = input.action === "REOPEN" && existing.pickupDate.getTime() < todayStart.getTime();
  const bumpedDate = new Date(todayStart.getTime() + 12 * 60 * 60 * 1000);

  const txResult = await prisma.$transaction(async (tx) => {
    const nextStatus = input.action === "CANCEL" ? PickupStatus.CANCELLED : PickupStatus.PENDING;

    const updateData: Prisma.PickupRequestUpdateManyMutationInput = {
      status: nextStatus,
      ...(input.action === "UNASSIGN" || input.action === "REOPEN"
        ? {
            assignedCollectorId: null,
            stoppedAt: null,
            handoverCode: null,
            handoverVerifiedAt: null,
            handoverFailedAttempts: 0,
          }
        : {}),
      ...(needsDateBump ? { pickupDate: bumpedDate } : {}),
    };

    const { count } = await tx.pickupRequest.updateMany({
      where: { id: pickupId, status: existing.status },
      data: updateData,
    });
    if (count === 0) return null;

    if (input.action === "CANCEL") {
      await tx.offer.updateMany({
        where: { pickupRequestId: pickupId, status: { in: [OfferStatus.PENDING, OfferStatus.ACCEPTED] } },
        data: { status: OfferStatus.REJECTED },
      });
      await tx.payment.updateMany({
        where: { pickupId, status: { in: [PaymentStatus.PENDING, PaymentStatus.FAILED] } },
        data: { status: PaymentStatus.CANCELLED },
      });
    } else if (input.action === "UNASSIGN") {
      await tx.offer.updateMany({
        where: { pickupRequestId: pickupId, status: OfferStatus.ACCEPTED },
        data: { status: OfferStatus.REJECTED },
      });
      await tx.pickupRequestItem.updateMany({
        where: { pickupRequestId: pickupId },
        data: { exactWeightKg: null },
      });
      await tx.weightRecord.updateMany({
        where: { pickupRequestId: pickupId },
        data: {
          exactWeightKg: null,
          loggedAt: null,
          loggedByCollectorId: null,
          rejectionCount: 0,
          lastRejectionReason: null,
          lastRejectedAt: null,
        },
      });
    } else if (input.action === "REOPEN") {
      await tx.pickupRequestItem.updateMany({
        where: { pickupRequestId: pickupId },
        data: { exactWeightKg: null },
      });
      await tx.weightRecord.updateMany({
        where: { pickupRequestId: pickupId },
        data: {
          exactWeightKg: null,
          loggedAt: null,
          loggedByCollectorId: null,
          rejectionCount: 0,
          lastRejectionReason: null,
          lastRejectedAt: null,
        },
      });
    }

    await tx.pickupTrackingEvent.create({
      data: { pickupRequestId: pickupId, status: nextStatus },
    });

    const auditLog = await recordAdminAudit(tx, {
      adminId,
      action: auditActionMap[input.action],
      entityType: "PICKUP",
      entityId: pickupId,
      reason: input.reason,
      metadata: {
        previousStatus: existing.status,
        newStatus: nextStatus,
        previousCollectorId: existing.assignedCollectorId,
        ...(needsDateBump ? { bumpedPickupDateTo: bumpedDate.toISOString() } : {}),
      },
    });

    const updatedPickup = await tx.pickupRequest.findUniqueOrThrow({
      where: { id: pickupId },
      select: { id: true, status: true, updatedAt: true },
    });

    return { updatedPickup, auditLog };
  });

  if (!txResult) {
    return {
      ok: false as const,
      status: 409,
      code: "CONFLICT",
      message: "Pickup status changed concurrently. Refresh and try again.",
    };
  }

  if (input.action === "CANCEL" || input.action === "UNASSIGN") {
    await removePickupFromActiveRoute(pickupId);
  }

  void invalidateAdminOverviewCache();

  try {
    emitToRoom(pickupId, PICKUP_STATUS_EVENT, {
      pickupRequestId: pickupId,
      status: txResult.updatedPickup.status,
      createdAt: txResult.updatedPickup.updatedAt,
    });
    if ((input.action === "UNASSIGN" || input.action === "CANCEL") && existing.assignedCollectorId) {
      const emitter = getIO().to(userRoomName(existing.assignedCollectorId)) as unknown as {
        emit: (event: string, payload: unknown) => void;
      };
      emitter.emit(JOB_ASSIGNED_EVENT, { pickupRequestId: pickupId });
    }
  } catch (err) {
    logger.debug({ err, pickupId }, "Skipped real-time broadcast for admin pickup action");
  }

  const reason = input.reason?.trim();

  if (input.action === "CANCEL") {
    void createNotification({
      userId: existing.requesterId,
      type: "PICKUP_STATUS_UPDATE",
      template: { kind: "ADMIN_PICKUP_CANCELLED", recipient: "HOUSEHOLD", reason },
      relatedPickupRequestId: pickupId,
    });

    const affectedCollectors = new Set<string>(existing.offers.map((o) => o.collectorId));
    if (existing.assignedCollectorId) affectedCollectors.add(existing.assignedCollectorId);
    for (const collectorId of affectedCollectors) {
      void createNotification({
        userId: collectorId,
        type: "PICKUP_STATUS_UPDATE",
        template: { kind: "ADMIN_PICKUP_CANCELLED", recipient: "COLLECTOR", reason },
        relatedPickupRequestId: pickupId,
      });
    }
  } else if (input.action === "UNASSIGN") {
    void createNotification({
      userId: existing.requesterId,
      type: "PICKUP_STATUS_UPDATE",
      template: { kind: "ADMIN_PICKUP_UNASSIGNED", recipient: "HOUSEHOLD", reason },
      relatedPickupRequestId: pickupId,
    });
    if (existing.assignedCollectorId) {
      void createNotification({
        userId: existing.assignedCollectorId,
        type: "PICKUP_STATUS_UPDATE",
        template: { kind: "ADMIN_PICKUP_UNASSIGNED", recipient: "COLLECTOR", reason },
        relatedPickupRequestId: pickupId,
      });
    }
  } else if (input.action === "REOPEN") {
    void createNotification({
      userId: existing.requesterId,
      type: "PICKUP_STATUS_UPDATE",
      template: { kind: "ADMIN_PICKUP_REOPENED", reason },
      relatedPickupRequestId: pickupId,
    });
  }

  const detail = await getAdminPickupDetail(pickupId);
  return { ok: true as const, pickup: detail, auditLog: txResult.auditLog };
}

export async function isPickupEligibleForOpenPool(pickupId: string): Promise<boolean> {
  const report = await prisma.wasteAnalysisReport.findFirst({
    where: { pickupRequest: { id: pickupId } },
    select: { needsAdminReview: true, reviewStatus: true },
  });
  if (!report) return true;
  return !report.needsAdminReview || report.reviewStatus === WasteAnalysisReviewStatus.REVIEWED;
}
