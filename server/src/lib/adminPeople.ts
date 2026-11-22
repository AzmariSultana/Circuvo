import { PickupStatus, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { getAdminAuditLogs, recordAdminAudit } from "./adminAudit";
import { invalidateAdminOverviewCache } from "./adminOverview";
import { parseAdminSearchQuery } from "./adminSearch";
import { logger } from "./logger";
import { createNotification } from "./notifications";
import { normalizeLocale, renderAccountStatusEmailCopy } from "./serverI18n";
import { paginateResults, paginationArgs, paginationQuerySchema } from "./pagination";
import { prisma } from "./prisma";
import { releaseActiveWork } from "./releaseActiveWork";
import { getIO, userRoomName } from "../realtime/socket";

const DELETED_EMAIL_SUFFIX = "@deleted.circuvo.invalid";

export const adminHouseholdsQuerySchema = paginationQuerySchema.extend({
  limit: z.coerce.number().min(1).max(100).default(30),
  search: z.string().trim().max(200).optional(),
  isBanned: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  /** NONE = households that haven't said which city corporation they are in. */
  city: z.enum(["DNCC", "DSCC", "NONE"]).optional(),
});
export type AdminHouseholdsQuery = z.infer<typeof adminHouseholdsQuerySchema>;

export const adminBanActionSchema = z
  .object({
    action: z.enum(["BAN", "UNBAN"]),
    reason: z.string().trim().max(500).optional(),
  })
  // The person is emailed the reason, so a ban always needs one.
  .refine((v) => v.action !== "BAN" || (v.reason?.length ?? 0) >= 3, { path: ["reason"], message: "Give a reason for the ban." });
export type AdminBanActionInput = z.infer<typeof adminBanActionSchema>;

function buildHouseholdSearchFilter(search: string): Prisma.UserWhereInput | null {
  const parsed = parseAdminSearchQuery(search);
  if (!parsed.raw) return null;

  const orClauses: Prisma.UserWhereInput[] = [];
  if (parsed.exactId) {
    orClauses.push({ id: parsed.exactId });
  }
  for (const variant of parsed.phoneVariants) {
    orClauses.push({ phone: { startsWith: variant } });
  }
  if (parsed.textQuery) {
    orClauses.push({ fullName: { contains: parsed.textQuery, mode: "insensitive" } });
    orClauses.push({ email: { contains: parsed.textQuery, mode: "insensitive" } });
    if (parsed.shortOrderCode) {
      orClauses.push({ id: { endsWith: parsed.shortOrderCode.toLowerCase() } });
    }
  }

  return orClauses.length > 0 ? { OR: orClauses } : null;
}

export async function listAdminHouseholds(query: AdminHouseholdsQuery) {
  const searchFilter = query.search ? buildHouseholdSearchFilter(query.search) : null;

  const where: Prisma.UserWhereInput = {
    role: Role.USER,
    OR: [{ email: null }, { email: { not: { endsWith: DELETED_EMAIL_SUFFIX } } }],
    ...(query.isBanned !== undefined ? { isBanned: query.isBanned } : {}),
    ...(query.city ? { cityCorporation: query.city === "NONE" ? null : query.city } : {}),
    ...(searchFilter ?? {}),
  };

  const rows = await prisma.user.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...paginationArgs(query),
    select: {
      id: true,
      email: true,
      phone: true,
      fullName: true,
      avatarUrl: true,
      formattedAddress: true,
      cityCorporation: true,
      isBanned: true,
      bannedAt: true,
      isEmailVerified: true,
      greenPointsBalance: true,
      totalGreenPoints: true,
      membershipLevel: true,
      createdAt: true,
      passwordHash: true,
      pinHash: true,
      _count: {
        select: {
          pickupRequestsMade: true,
          complaintsFiled: true,
          complaintsAgainst: true,
        },
      },
    },
  });

  const { items, nextCursor } = paginateResults(rows, query.limit);
  const userIds = items.map((u) => u.id);

  const [completedCounts, paidSums] =
    userIds.length > 0
      ? await Promise.all([
          prisma.pickupRequest.groupBy({
            by: ["requesterId"],
            where: { requesterId: { in: userIds }, status: PickupStatus.COMPLETED },
            _count: true,
          }),
          prisma.payment.groupBy({
            by: ["customerId"],
            where: { customerId: { in: userIds }, status: "COMPLETED" },
            _sum: { amount: true },
          }),
        ])
      : [[], []];

  const completedByUserId = new Map(completedCounts.map((c) => [c.requesterId, c._count]));
  const earnedByUserId = new Map(paidSums.map((p) => [p.customerId, p._sum.amount ?? 0]));

  const formatted = items.map((user) => ({
    id: user.id,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    formattedAddress: user.formattedAddress,
    cityCorporation: user.cityCorporation,
    isBanned: user.isBanned,
    bannedAt: user.bannedAt,
    isEmailVerified: user.isEmailVerified,
    greenPointsBalance: user.greenPointsBalance,
    totalGreenPoints: user.totalGreenPoints,
    membershipLevel: user.membershipLevel,
    createdAt: user.createdAt,
    /** False for phone-only households the call center serves (no password, PIN or email). */
    hasAppAccess: !!(user.passwordHash || user.pinHash || user.email),
    totalPickups: user._count.pickupRequestsMade,
    completedPickups: completedByUserId.get(user.id) ?? 0,
    totalEarnedBdt: Math.round((earnedByUserId.get(user.id) ?? 0) * 100) / 100,
    complaintsFiledCount: user._count.complaintsFiled,
    complaintsAgainstCount: user._count.complaintsAgainst,
  }));

  return { items: formatted, nextCursor };
}

export async function getAdminPersonDetail(expectedRole: "USER" | "COLLECTOR", id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      role: true,
      email: true,
      phone: true,
      fullName: true,
      avatarUrl: true,
      formattedAddress: true,
      cityCorporation: true,
      isBanned: true,
      bannedAt: true,
      isEmailVerified: true,
      greenPointsBalance: true,
      totalGreenPoints: true,
      membershipLevel: true,
      createdAt: true,
      passwordHash: true,
      pinHash: true,
      collectorProfile:
        expectedRole === "COLLECTOR"
          ? {
              select: {
                vehicleType: true,
                vehicleNumber: true,
                licenseNumber: true,
                nidNumber: true,
                serviceArea: true,
                serviceAreaRadiusKm: true,
                verificationStatus: true,
                verificationDocumentUrl: true,
                verificationRejectionReason: true,
                verificationReviewedAt: true,
                averageRating: true,
                totalRatings: true,
              },
            }
          : false,
      profileUpdateRequests:
        expectedRole === "COLLECTOR"
          ? {
              where: { status: "PENDING" },
              take: 1,
              select: {
                id: true,
                collectorId: true,
                status: true,
                requestedChanges: true,
                rejectionReason: true,
                createdAt: true,
                updatedAt: true,
              },
            }
          : false,
    },
  });

  if (!user || user.role !== expectedRole) {
    return null;
  }

  const pickupWhere: Prisma.PickupRequestWhereInput =
    expectedRole === "COLLECTOR" ? { assignedCollectorId: id } : { requesterId: id };
  const paymentWhere: Prisma.PaymentWhereInput =
    expectedRole === "COLLECTOR" ? { payerId: id } : { customerId: id };
  const auditEntityType = expectedRole === "COLLECTOR" ? "COLLECTOR" : "HOUSEHOLD";

  const [
    pickupStatusGroups,
    completedPaymentAgg,
    completedWeightAgg,
    complaintsFiledCount,
    complaintsAgainstCount,
    recentPickups,
    recentPayments,
    recentPointsTransactions,
    complaints,
    auditLogs,
    stoppedPickupsCount,
    collectorStocks,
    handovers,
  ] = await Promise.all([
    prisma.pickupRequest.groupBy({
      by: ["status"],
      where: pickupWhere,
      _count: true,
    }),
    prisma.payment.aggregate({
      where: { ...paymentWhere, status: "COMPLETED" },
      _sum: { amount: true },
    }),
    prisma.pickupRequestItem.aggregate({
      where: {
        pickupRequest: { ...pickupWhere, status: PickupStatus.COMPLETED },
        exactWeightKg: { not: null },
      },
      _sum: { exactWeightKg: true },
    }),
    prisma.complaint.count({ where: { complainantId: id } }),
    prisma.complaint.count({ where: { againstUserId: id } }),
    prisma.pickupRequest.findMany({
      where: pickupWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 15,
      select: {
        id: true,
        status: true,
        pickupDate: true,
        createdAt: true,
        completedAt: true,
        serviceArea: true,
        pickupFormattedAddress: true,
        items: {
          select: {
            category: true,
            materialKey: true,
            quantity: true,
            quantityUnit: true,
            exactWeightKg: true,
          },
        },
        requester: { select: { id: true, fullName: true } },
        assignedCollector: { select: { id: true, fullName: true } },
        payments: {
          take: 1,
          select: {
            amount: true,
            status: true,
            paymentMethod: true,
            cashDisputedAt: true,
          },
        },
      },
    }),
    prisma.payment.findMany({
      where: paymentWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 15,
      select: {
        id: true,
        pickupId: true,
        amount: true,
        paymentMethod: true,
        status: true,
        cashDisputedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.greenPointsTransaction.findMany({
      where: { userId: id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 15,
      select: {
        id: true,
        pickupRequestId: true,
        points: true,
        type: true,
        category: true,
        description: true,
        createdAt: true,
      },
    }),
    prisma.complaint.findMany({
      where: { OR: [{ complainantId: id }, { againstUserId: id }] },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 15,
      select: {
        id: true,
        pickupRequestId: true,
        description: true,
        status: true,
        resolutionNotes: true,
        targetReply: true,
        targetRepliedAt: true,
        createdAt: true,
        resolvedAt: true,
        complainantId: true,
        againstUserId: true,
        complainant: { select: { id: true, fullName: true } },
        againstUser: { select: { id: true, fullName: true } },
      },
    }),
    getAdminAuditLogs(auditEntityType, id, 30),
    expectedRole === "COLLECTOR"
      ? prisma.pickupRequest.count({
          where: { assignedCollectorId: id, stoppedAt: { not: null } },
        })
      : Promise.resolve(0),
    expectedRole === "COLLECTOR"
      ? prisma.collectorStock.findMany({
          where: { collectorId: id, weightKg: { gt: 0 } },
          select: { material: true, weightKg: true, updatedAt: true },
          orderBy: { weightKg: "desc" },
        })
      : Promise.resolve([]),
    expectedRole === "COLLECTOR"
      ? prisma.handoverRequest.findMany({
          where: { collectorId: id },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 10,
          select: {
            id: true,
            status: true,
            totalWeightKg: true,
            materials: true,
            rejectionReason: true,
            reviewedAt: true,
            createdAt: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const currentStockKg =
    Math.round(collectorStocks.reduce((sum, s) => sum + s.weightKg, 0) * 100) / 100;

  let totalPickups = 0;
  let completedPickups = 0;
  let cancelledPickups = 0;
  for (const group of pickupStatusGroups) {
    totalPickups += group._count;
    if (group.status === PickupStatus.COMPLETED) completedPickups = group._count;
    if (group.status === PickupStatus.CANCELLED) cancelledPickups = group._count;
  }

  // Refresh tokens rotate on every app open, so the newest one is when they were last active.
  const lastSession = await prisma.refreshToken.findFirst({ where: { userId: id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });

  return {
    person: {
      lastActiveAt: lastSession?.createdAt ?? null,
      hasAppAccess: !!(user.passwordHash || user.pinHash || user.email),
      id: user.id,
      role: user.role,
      email: user.email,
      phone: user.phone,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      formattedAddress: user.formattedAddress,
      cityCorporation: user.cityCorporation,
      isBanned: user.isBanned,
      bannedAt: user.bannedAt,
      isEmailVerified: user.isEmailVerified,
      greenPointsBalance: user.greenPointsBalance,
      totalGreenPoints: user.totalGreenPoints,
      membershipLevel: user.membershipLevel,
      createdAt: user.createdAt,
      collectorProfile: user.collectorProfile || null,
      pendingProfileUpdate:
        Array.isArray(user.profileUpdateRequests) && user.profileUpdateRequests.length > 0
          ? user.profileUpdateRequests[0]
          : null,
    },
    stats: {
      totalPickups,
      completedPickups,
      cancelledPickups,
      totalPaidOrEarnedBdt: Math.round((completedPaymentAgg._sum.amount ?? 0) * 100) / 100,
      totalWeightKg: Math.round((completedWeightAgg._sum.exactWeightKg ?? 0) * 100) / 100,
      pointsBalance: user.greenPointsBalance,
      lifetimePoints: user.totalGreenPoints,
      complaintsFiledCount,
      complaintsAgainstCount,
      stoppedPickupsCount,
      currentStockKg,
    },
    collectorStocks,
    handovers,
    recentPickups: recentPickups.map((p) => ({
      id: p.id,
      status: p.status,
      pickupDate: p.pickupDate,
      createdAt: p.createdAt,
      completedAt: p.completedAt,
      serviceArea: p.serviceArea,
      pickupFormattedAddress: p.pickupFormattedAddress,
      items: p.items,
      counterpartName:
        expectedRole === "COLLECTOR" ? p.requester.fullName : p.assignedCollector?.fullName ?? null,
      payment: p.payments[0] ?? null,
    })),
    recentPayments,
    recentPointsTransactions,
    complaints: complaints.map((c) => ({
      id: c.id,
      pickupRequestId: c.pickupRequestId,
      description: c.description,
      status: c.status,
      resolutionNotes: c.resolutionNotes,
      targetReply: c.targetReply,
      targetRepliedAt: c.targetRepliedAt,
      createdAt: c.createdAt,
      resolvedAt: c.resolvedAt,
      roleInComplaint: c.complainantId === id ? ("FILED" as const) : ("AGAINST" as const),
      complainant: c.complainant,
      againstUser: c.againstUser,
    })),
    auditLogs,
  };
}

const BAN_ENTITY = { USER: "HOUSEHOLD", COLLECTOR: "COLLECTOR", DEALER: "DEALER" } as const;
const BAN_NOT_FOUND = { USER: "Household not found.", COLLECTOR: "Collector not found.", DEALER: "Dealer not found." } as const;

/**
 * Ban or unban a household, collector or dealer: signs a banned account out everywhere, hands
 * their live work back, and tells them (in the app and by email) with the reason.
 */
export async function banOrUnbanAccount(
  userId: string,
  adminId: string,
  input: AdminBanActionInput,
  role: "USER" | "COLLECTOR" | "DEALER",
) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true, email: true, fullName: true },
  });

  if (!existing || existing.role !== role || existing.email?.endsWith(DELETED_EMAIL_SUFFIX)) {
    return { ok: false as const, status: 404, code: "NOT_FOUND", message: BAN_NOT_FOUND[role] };
  }

  const nextBanned = input.action === "BAN";
  const now = new Date();
  const entity = BAN_ENTITY[role];

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: userId },
      data: {
        isBanned: nextBanned,
        bannedAt: nextBanned ? now : null,
      },
      select: {
        id: true,
        isBanned: true,
        bannedAt: true,
        fullName: true,
        email: true,
        preferredLocale: true,
      },
    });

    await recordAdminAudit(tx, {
      adminId,
      action: `${entity}_${nextBanned ? "BAN" : "UNBAN"}` as const,
      entityType: entity,
      entityId: userId,
      reason: input.reason,
    });

    return user;
  });

  if (nextBanned) {
    await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    });
    try {
      getIO().in(userRoomName(userId)).disconnectSockets(true);
    } catch (err) {
      logger.debug({ err, userId }, "Skipped socket disconnect during ban");
    }
    await releaseActiveWork(userId, "SUSPENDED");
  }

  void invalidateAdminOverviewCache();

  {
    const copy = renderAccountStatusEmailCopy(
      updated.fullName,
      nextBanned ? "BAN" : "UNBAN",
      role,
      normalizeLocale(updated.preferredLocale),
      input.reason,
    );
    void createNotification({ userId, type: "SECURITY_ALERT", title: copy.title, message: copy.message, email: true });
  }

  return {
    ok: true as const,
    user: {
      id: updated.id,
      isBanned: updated.isBanned,
      bannedAt: updated.bannedAt,
    },
  };
}

export const adminHouseholdCitySchema = z.object({ cityCorporation: z.enum(["DNCC", "DSCC"]).nullable() });

/** Admin corrects which city corporation a household or collector is in (city figures use it). */
export async function setPersonCityCorporation(adminId: string, id: string, role: "USER" | "COLLECTOR", cityCorporation: "DNCC" | "DSCC" | null) {
  const user = await prisma.user.findFirst({ where: { id, role }, select: { cityCorporation: true } });
  if (!user) return null;
  const updated = await prisma.user.update({ where: { id }, data: { cityCorporation }, select: { id: true, cityCorporation: true } });
  await recordAdminAudit(prisma, {
    adminId,
    actorRole: "ADMIN",
    action: "PERSON_CITY_UPDATE",
    entityType: role === "COLLECTOR" ? "COLLECTOR" : "HOUSEHOLD",
    entityId: id,
    metadata: { from: user.cityCorporation, to: cityCorporation },
  }).catch(() => undefined);
  void invalidateAdminOverviewCache();
  return updated;
}
