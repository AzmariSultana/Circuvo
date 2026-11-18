import { HandoverStatus, Prisma } from "@prisma/client";
import { OPEN_HANDOVER_SQL, OPEN_HANDOVER_STATUSES, isOpenHandover } from "./handoverStatus";
import { z } from "zod";
import { recordAdminAudit } from "./adminAudit";
import { invalidateAdminOverviewCache, OVERVIEW_CITIES } from "./adminOverview";
import { buildPhoneSearchVariants, parseAdminSearchQuery } from "./adminSearch";
import { recordVerifiedTransferTowardPrograms, removeFromStock } from "./collectorStock";
import { createNotification } from "./notifications";
import { paginateResults, paginationArgs, paginationQuerySchema } from "./pagination";
import { prisma } from "./prisma";

export const adminHandoversQuerySchema = paginationQuerySchema.extend({
  limit: z.coerce.number().min(1).max(100).default(30),
  city: z.enum(OVERVIEW_CITIES).default("ALL"),
  status: z.enum(["ALL", "PENDING", "ACCEPTED", "REJECTED"]).default("ALL"),
  search: z.string().trim().max(120).optional(),
});
export type AdminHandoversQuery = z.infer<typeof adminHandoversQuerySchema>;

export const adminRejectHandoverSchema = z.object({
  reason: z.string().trim().min(1, "Rejection reason is required.").max(500),
});

export interface HandoverSummaryCounts {
  pendingCount: number;
  pendingKg: number;
  acceptedCount: number;
  acceptedKg: number;
  rejectedCount: number;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export async function getCityHandoverSummary(cityParam: string | null): Promise<HandoverSummaryCounts> {
  const rows = await prisma.$queryRaw<{
    pendingCount: number;
    pendingKg: number;
    acceptedCount: number;
    acceptedKg: number;
    rejectedCount: number;
  }[]>`
    SELECT
      COUNT(*) FILTER (WHERE h.status IN ${OPEN_HANDOVER_SQL})::int AS "pendingCount",
      COALESCE(SUM(h."totalWeightKg") FILTER (WHERE h.status IN ${OPEN_HANDOVER_SQL}), 0)::float8 AS "pendingKg",
      COUNT(*) FILTER (WHERE h.status = 'ACCEPTED')::int AS "acceptedCount",
      COALESCE(SUM(h."totalWeightKg") FILTER (WHERE h.status = 'ACCEPTED'), 0)::float8 AS "acceptedKg",
      COUNT(*) FILTER (WHERE h.status = 'REJECTED')::int AS "rejectedCount"
    FROM "HandoverRequest" h
    JOIN "User" c ON c.id = h."collectorId"
    WHERE ${cityParam}::text IS NULL OR COALESCE(c."cityCorporation"::text, 'NONE') = ${cityParam}
  `;

  const row = rows[0];
  return {
    pendingCount: row?.pendingCount ?? 0,
    pendingKg: roundTo(row?.pendingKg ?? 0, 2),
    acceptedCount: row?.acceptedCount ?? 0,
    acceptedKg: roundTo(row?.acceptedKg ?? 0, 2),
    rejectedCount: row?.rejectedCount ?? 0,
  };
}

export async function listAdminHandovers(query: AdminHandoversQuery) {
  const andClauses: Prisma.HandoverRequestWhereInput[] = [];
  if (query.city !== "ALL") {
    andClauses.push({ collector: { cityCorporation: query.city === "NONE" ? null : query.city } });
  }
  if (query.status !== "ALL") {
    andClauses.push({ status: query.status as HandoverStatus });
  }
  if (query.search) {
    const parsedSearch = parseAdminSearchQuery(query.search);
    const orClauses: Prisma.HandoverRequestWhereInput[] = [];
    if (parsedSearch.exactId) {
      orClauses.push({ id: parsedSearch.exactId }, { collectorId: parsedSearch.exactId });
    } else if (parsedSearch.shortOrderCode) {
      orClauses.push({ id: { endsWith: parsedSearch.shortOrderCode.toLowerCase() } });
    }
    if (parsedSearch.phoneVariants.length > 0) {
      orClauses.push(
        ...parsedSearch.phoneVariants.map((prefix) => ({
          collector: { phone: { startsWith: prefix } },
        })),
      );
    }
    if (parsedSearch.textQuery) {
      const q = parsedSearch.textQuery;
      orClauses.push(
        { collector: { fullName: { contains: q, mode: "insensitive" } } },
        { collector: { email: { contains: q, mode: "insensitive" } } },
        { collector: { collectorProfile: { serviceArea: { contains: q, mode: "insensitive" } } } },
      );
    } else if (buildPhoneSearchVariants(query.search).length === 0 && !parsedSearch.exactId) {
      orClauses.push({
        collector: { fullName: { contains: query.search, mode: "insensitive" } },
      });
    }
    if (orClauses.length > 0) {
      andClauses.push({ OR: orClauses });
    }
  }

  const [rows, summary] = await Promise.all([
    prisma.handoverRequest.findMany({
      where: andClauses.length > 0 ? { AND: andClauses } : {},
      orderBy: [{ status: "asc" }, { createdAt: "desc" }, { id: "desc" }],
      ...paginationArgs(query),
      include: {
        collector: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            email: true,
            cityCorporation: true,
            collectorProfile: {
              select: {
                serviceArea: true,
                vehicleType: true,
                vehicleNumber: true,
              },
            },
          },
        },
      },
    }),
    getCityHandoverSummary(query.city === "ALL" ? null : query.city),
  ]);

  const { items, nextCursor } = paginateResults(rows, query.limit);
  return { items, nextCursor, summary };
}

export async function reviewHandoverAsAdmin(input: {
  adminId: string;
  handoverId: string;
  action: "ACCEPT" | "REJECT";
  reason?: string;
}) {
  const existing = await prisma.handoverRequest.findUnique({
    where: { id: input.handoverId },
    select: {
      id: true,
      collectorId: true,
      status: true,
      totalWeightKg: true,
      materials: true,
      collector: {
        select: {
          cityCorporation: true,
          collectorProfile: { select: { serviceArea: true } },
        },
      },
    },
  });
  if (!existing) {
    return { ok: false as const, status: 404, code: "NOT_FOUND", message: "Handover request not found." };
  }
  if (!isOpenHandover(existing.status)) {
    return {
      ok: false as const,
      status: 400,
      code: "BAD_REQUEST",
      message: `Handover is already ${existing.status}.`,
    };
  }

  if (input.action === "ACCEPT") {
    const updated = await prisma.$transaction(async (tx) => {
      const { count } = await tx.handoverRequest.updateMany({
        where: { id: existing.id, status: { in: OPEN_HANDOVER_STATUSES } },
        data: { status: HandoverStatus.ACCEPTED, reviewedAt: new Date() },
      });
      if (count === 0) return null;

      const materials = (existing.materials as { material: string; weightKg: number }[]) ?? [];
      await removeFromStock(
        tx,
        existing.collectorId,
        materials.filter((m) => m && typeof m.weightKg === "number"),
      );
      await recordVerifiedTransferTowardPrograms(
        tx,
        existing.collector.cityCorporation,
        existing.collector.collectorProfile?.serviceArea,
        existing.totalWeightKg,
      );

      await recordAdminAudit(tx, {
        adminId: input.adminId,
        action: "HANDOVER_ACCEPT",
        entityType: "HANDOVER",
        entityId: existing.id,
        reason: input.reason,
        metadata: {
          collectorId: existing.collectorId,
          totalWeightKg: existing.totalWeightKg,
        },
      });

      return tx.handoverRequest.findUniqueOrThrow({ where: { id: existing.id } });
    });

    if (!updated) {
      return { ok: false as const, status: 409, code: "CONFLICT", message: "This handover was already reviewed." };
    }

    void invalidateAdminOverviewCache();
    void createNotification({
      userId: existing.collectorId,
      type: "GENERIC",
      template: {
        kind: "HANDOVER_ACCEPTED",
        totalWeightKg: existing.totalWeightKg,
      },
    });
    return { ok: true as const, handover: updated };
  }

  const trimmedReason = input.reason?.trim().slice(0, 500) ?? "";
  if (!trimmedReason) {
    return { ok: false as const, status: 400, code: "BAD_REQUEST", message: "Rejection reason is required." };
  }

  const updated = await prisma.$transaction(async (tx) => {
    const { count } = await tx.handoverRequest.updateMany({
      where: { id: existing.id, status: { in: OPEN_HANDOVER_STATUSES } },
      data: {
        status: HandoverStatus.REJECTED,
        rejectionReason: trimmedReason,
        reviewedAt: new Date(),
      },
    });
    if (count === 0) return null;

    await recordAdminAudit(tx, {
      adminId: input.adminId,
      action: "HANDOVER_REJECT",
      entityType: "HANDOVER",
      entityId: existing.id,
      reason: trimmedReason,
      metadata: {
        collectorId: existing.collectorId,
        totalWeightKg: existing.totalWeightKg,
      },
    });

    return tx.handoverRequest.findUniqueOrThrow({ where: { id: existing.id } });
  });

  if (!updated) {
    return { ok: false as const, status: 409, code: "CONFLICT", message: "This handover was already reviewed." };
  }

  void invalidateAdminOverviewCache();
  void createNotification({
    userId: existing.collectorId,
    type: "GENERIC",
    template: {
      kind: "HANDOVER_REJECTED",
      totalWeightKg: existing.totalWeightKg,
      reason: trimmedReason,
    },
  });
  return { ok: true as const, handover: updated };
}
