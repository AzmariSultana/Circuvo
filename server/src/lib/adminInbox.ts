import { PaymentStatus, Prisma, SupportThreadStatus, UpdateStatus, VerificationStatus, WasteAnalysisReviewStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./prisma";

export const INBOX_QUEUE_KEYS = [
  "complaints",
  "cashDisputes",
  "wasteReviews",
  "verifications",
  "profileUpdates",
] as const;
export type InboxQueueKey = (typeof INBOX_QUEUE_KEYS)[number];

export const INBOX_QUEUE_TABS = ["ALL", ...INBOX_QUEUE_KEYS] as const;
export type InboxQueueTab = (typeof INBOX_QUEUE_TABS)[number];

export const INBOX_SLA_WARN_HOURS = 24;
export const INBOX_SLA_BREACH_HOURS = 48;

export type InboxSlaStatus = "OK" | "WARN" | "BREACH";

export const INBOX_QUEUE_ORDER: Record<InboxQueueKey, number> = {
  complaints: 0,
  cashDisputes: 1,
  wasteReviews: 2,
  verifications: 3,
  profileUpdates: 4,
};

export const adminInboxQuerySchema = z.object({
  queue: z.enum(INBOX_QUEUE_TABS).default("ALL"),
  limit: z.coerce.number().min(1).max(50).default(25),
  cursor: z.string().optional(),
  includeCounts: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v !== "false"),
});
export type AdminInboxQuery = z.infer<typeof adminInboxQuerySchema>;

export interface InboxCursor {
  ts: string;
  k: number;
  id: string;
}

export function computeSlaStatus(ageHours: number): InboxSlaStatus {
  if (ageHours >= INBOX_SLA_BREACH_HOURS) return "BREACH";
  if (ageHours >= INBOX_SLA_WARN_HOURS) return "WARN";
  return "OK";
}

export function computeSlaMeta(since: Date, nowMs: number = Date.now()) {
  const diffMs = Math.max(0, nowMs - since.getTime());
  const ageMinutes = Math.floor(diffMs / 60_000);
  const ageHours = Math.floor(diffMs / 3_600_000);
  return {
    sortAt: since.toISOString(),
    ageMinutes,
    ageHours,
    slaStatus: computeSlaStatus(ageHours),
  };
}

export function encodeInboxCursor(cursor: InboxCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeInboxCursor(raw?: string): InboxCursor | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as unknown;
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof (parsed as InboxCursor).ts !== "string" ||
      typeof (parsed as InboxCursor).k !== "number" ||
      typeof (parsed as InboxCursor).id !== "string"
    ) {
      return null;
    }
    const tsDate = new Date((parsed as InboxCursor).ts);
    if (Number.isNaN(tsDate.getTime())) return null;
    if ((parsed as InboxCursor).k < 0 || (parsed as InboxCursor).k > 4) return null;
    if (!(parsed as InboxCursor).id) return null;
    return parsed as InboxCursor;
  } catch {
    return null;
  }
}

export interface SortableInboxCandidate {
  queue: InboxQueueKey;
  id: string;
  sortAt: string;
}

/**
 * Deterministic total order across all heterogeneous Inbox queues:
 * oldest waiting timestamp first, then queue rank, then ID.
 */
export function compareInboxItems(a: SortableInboxCandidate, b: SortableInboxCandidate): number {
  const aTime = new Date(a.sortAt).getTime();
  const bTime = new Date(b.sortAt).getTime();
  if (aTime !== bTime) return aTime - bTime;

  const rankDiff = INBOX_QUEUE_ORDER[a.queue] - INBOX_QUEUE_ORDER[b.queue];
  if (rankDiff !== 0) return rankDiff;

  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function buildQueueKeysetClause<TField extends "createdAt" | "cashDisputedAt">(
  field: TField,
  queue: InboxQueueKey,
  cursor: InboxCursor | null,
): Record<string, unknown> | undefined {
  if (!cursor) return undefined;
  const cursorDate = new Date(cursor.ts);
  const queueRank = INBOX_QUEUE_ORDER[queue];

  if (queueRank < cursor.k) {
    return { [field]: { gt: cursorDate } };
  }
  if (queueRank === cursor.k) {
    return {
      OR: [
        { [field]: { gt: cursorDate } },
        { [field]: cursorDate, id: { gt: cursor.id } },
      ],
    };
  }
  return { [field]: { gte: cursorDate } };
}

async function fetchComplaintQueueItems(take: number, cursor: InboxCursor | null, nowMs: number) {
  const keyset = buildQueueKeysetClause("createdAt", "complaints", cursor) as
    | Prisma.ComplaintWhereInput
    | undefined;

  const rows = await prisma.complaint.findMany({
    where: {
      status: { in: ["OPEN", "IN_REVIEW"] },
      ...(keyset ? { AND: [keyset] } : {}),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take,
    select: {
      id: true,
      pickupRequestId: true,
      description: true,
      status: true,
      resolutionNotes: true,
      targetReply: true,
      targetRepliedAt: true,
      photos: true,
      createdAt: true,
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
    },
  });

  return rows.map((row) => ({
    queue: "complaints" as const,
    id: row.id,
    ...computeSlaMeta(row.createdAt, nowMs),
    data: row,
  }));
}

async function fetchCashDisputeQueueItems(take: number, cursor: InboxCursor | null, nowMs: number) {
  const keyset = buildQueueKeysetClause("cashDisputedAt", "cashDisputes", cursor) as
    | Prisma.PaymentWhereInput
    | undefined;

  const rows = await prisma.payment.findMany({
    where: {
      status: { not: PaymentStatus.COMPLETED },
      cashDisputedAt: { not: null },
      ...(keyset ? { AND: [keyset] } : {}),
    },
    orderBy: [{ cashDisputedAt: "asc" }, { id: "asc" }],
    take,
    select: {
      id: true,
      pickupId: true,
      amount: true,
      paymentMethod: true,
      status: true,
      cashDisputedAt: true,
      cashRejectionCount: true,
      createdAt: true,
      customer: { select: { id: true, fullName: true, email: true, phone: true } },
      payer: { select: { id: true, fullName: true, email: true, phone: true } },
      pickup: {
        select: {
          id: true,
          status: true,
          completedAt: true,
          serviceArea: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    queue: "cashDisputes" as const,
    id: row.id,
    ...computeSlaMeta(row.cashDisputedAt ?? row.createdAt, nowMs),
    data: row,
  }));
}

async function fetchWasteReviewQueueItems(take: number, cursor: InboxCursor | null, nowMs: number) {
  const keyset = buildQueueKeysetClause("createdAt", "wasteReviews", cursor) as
    | Prisma.WasteAnalysisReportWhereInput
    | undefined;

  const rows = await prisma.wasteAnalysisReport.findMany({
    where: {
      needsAdminReview: true,
      reviewStatus: WasteAnalysisReviewStatus.PENDING,
      ...(keyset ? { AND: [keyset] } : {}),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take,
    select: {
      id: true,
      photoUrls: true,
      description: true,
      visualCondition: true,
      objectType: true,
      suggestedCategory: true,
      confidence: true,
      aiSummary: true,
      reviewReason: true,
      reviewStatus: true,
      reviewNotes: true,
      createdAt: true,
      requester: { select: { id: true, fullName: true, email: true, phone: true, role: true } },
      pickupRequest: {
        select: {
          id: true,
          status: true,
          pickupDate: true,
          pickupFormattedAddress: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    queue: "wasteReviews" as const,
    id: row.id,
    ...computeSlaMeta(row.createdAt, nowMs),
    data: row,
  }));
}

async function fetchVerificationQueueItems(take: number, cursor: InboxCursor | null, nowMs: number) {
  const keyset = buildQueueKeysetClause("createdAt", "verifications", cursor) as
    | Prisma.CollectorProfileWhereInput
    | undefined;

  const rows = await prisma.collectorProfile.findMany({
    where: {
      verificationStatus: VerificationStatus.PENDING,
      ...(keyset ? { AND: [keyset] } : {}),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take,
    select: {
      id: true,
      userId: true,
      vehicleType: true,
      vehicleNumber: true,
      licenseNumber: true,
      nidNumber: true,
      serviceArea: true,
      serviceAreaRadiusKm: true,
      verificationStatus: true,
      verificationDocumentUrl: true,
      verificationRejectionReason: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          avatarUrl: true,
          cityCorporation: true,
          isBanned: true,
          createdAt: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    queue: "verifications" as const,
    id: row.id,
    ...computeSlaMeta(row.createdAt, nowMs),
    data: row,
  }));
}

async function fetchProfileUpdateQueueItems(take: number, cursor: InboxCursor | null, nowMs: number) {
  const keyset = buildQueueKeysetClause("createdAt", "profileUpdates", cursor) as
    | Prisma.CollectorProfileUpdateRequestWhereInput
    | undefined;

  const rows = await prisma.collectorProfileUpdateRequest.findMany({
    where: {
      status: UpdateStatus.PENDING,
      ...(keyset ? { AND: [keyset] } : {}),
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take,
    select: {
      id: true,
      collectorId: true,
      status: true,
      requestedChanges: true,
      createdAt: true,
      collector: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          avatarUrl: true,
          cityCorporation: true,
          collectorProfile: {
            select: {
              vehicleType: true,
              vehicleNumber: true,
              licenseNumber: true,
              nidNumber: true,
              serviceArea: true,
              serviceAreaRadiusKm: true,
            },
          },
        },
      },
    },
  });

  return rows.map((row) => ({
    queue: "profileUpdates" as const,
    id: row.id,
    ...computeSlaMeta(row.createdAt, nowMs),
    data: row,
  }));
}

export async function getAdminInboxCounts() {
  const [complaints, cashDisputes, wasteReviews, verifications, profileUpdates, supportOpen, supportUnread] =
    await Promise.all([
      prisma.complaint.count({ where: { status: { in: ["OPEN", "IN_REVIEW"] } } }),
      prisma.payment.count({
        where: { status: { not: PaymentStatus.COMPLETED }, cashDisputedAt: { not: null } },
      }),
      prisma.wasteAnalysisReport.count({
        where: { needsAdminReview: true, reviewStatus: WasteAnalysisReviewStatus.PENDING },
      }),
      prisma.collectorProfile.count({
        where: { verificationStatus: VerificationStatus.PENDING },
      }),
      prisma.collectorProfileUpdateRequest.count({ where: { status: UpdateStatus.PENDING } }),
      prisma.supportThread.count({ where: { status: SupportThreadStatus.OPEN } }),
      prisma.supportThread.count({ where: { unreadByAdmin: { gt: 0 } } }),
    ]);

  return {
    complaints,
    cashDisputes,
    wasteReviews,
    verifications,
    profileUpdates,
    support: supportOpen,
    supportUnread,
    total: complaints + cashDisputes + wasteReviews + verifications + profileUpdates,
  };
}

export async function listAdminInbox(query: AdminInboxQuery) {
  const decodedCursor = query.cursor ? decodeInboxCursor(query.cursor) : null;
  if (query.cursor && !decodedCursor) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid pagination cursor.",
    };
  }

  const nowMs = Date.now();
  const take = query.limit + 1;

  const countsPromise = query.includeCounts ? getAdminInboxCounts() : Promise.resolve(null);

  const queuesToFetch: InboxQueueKey[] =
    query.queue === "ALL" ? [...INBOX_QUEUE_KEYS] : [query.queue];

  const queueBuckets = await Promise.all(
    queuesToFetch.map((q) => {
      switch (q) {
        case "complaints":
          return fetchComplaintQueueItems(take, decodedCursor, nowMs);
        case "cashDisputes":
          return fetchCashDisputeQueueItems(take, decodedCursor, nowMs);
        case "wasteReviews":
          return fetchWasteReviewQueueItems(take, decodedCursor, nowMs);
        case "verifications":
          return fetchVerificationQueueItems(take, decodedCursor, nowMs);
        case "profileUpdates":
          return fetchProfileUpdateQueueItems(take, decodedCursor, nowMs);
      }
    }),
  );

  const counts = await countsPromise;
  const merged = queueBuckets.flat().sort(compareInboxItems);

  const hasMore = merged.length > query.limit;
  const items = hasMore ? merged.slice(0, query.limit) : merged;
  const last = items[items.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeInboxCursor({
          ts: last.sortAt,
          k: INBOX_QUEUE_ORDER[last.queue],
          id: last.id,
        })
      : null;

  return {
    ok: true as const,
    counts,
    items,
    nextCursor,
  };
}
