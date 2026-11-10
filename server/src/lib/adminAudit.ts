import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";

export type AdminAuditDbClient = PrismaClient | Prisma.TransactionClient;

export type AdminAuditEntityType =
  | "PICKUP"
  | "COLLECTOR"
  | "DEALER"
  | "HOUSEHOLD"
  | "COMPLAINT"
  | "PAYMENT"
  | "WASTE_REVIEW"
  | "HANDOVER"
  | "SUPPORT_THREAD"
  | "SETTINGS";

export type AdminAuditAction =
  | "PICKUP_CANCEL"
  | "PICKUP_REOPEN"
  | "PICKUP_UNASSIGN"
  | "COLLECTOR_APPROVE"
  | "COLLECTOR_REJECT"
  | "COLLECTOR_BAN"
  | "COLLECTOR_UNBAN"
  | "COLLECTOR_PROFILE_UPDATE_APPROVE"
  | "COLLECTOR_PROFILE_UPDATE_REJECT"
  | "DEALER_APPROVE"
  | "DEALER_REJECT"
  | "HOUSEHOLD_BAN"
  | "HOUSEHOLD_UNBAN"
  | "COMPLAINT_STATUS_UPDATE"
  | "PAYMENT_DISPUTE_MARK_PAID"
  | "PAYMENT_DISPUTE_REOPEN"
  | "WASTE_REVIEW_APPROVE"
  | "WASTE_REVIEW_DISMISS"
  | "HANDOVER_ACCEPT"
  | "HANDOVER_REJECT"
  | "SUPPORT_THREAD_RESOLVE"
  | "SUPPORT_THREAD_REOPEN"
  | "DATA_SHARING_UPDATE";

export interface RecordAdminAuditInput {
  adminId: string;
  action: AdminAuditAction;
  entityType: AdminAuditEntityType;
  entityId: string;
  reason?: string | null;
  metadata?: Prisma.InputJsonValue;
}

const MAX_AUDIT_REASON_LENGTH = 500;

export function normalizeAuditReason(reason?: string | null): string | null {
  if (!reason) return null;
  const trimmed = reason.trim();
  if (!trimmed) return null;
  return trimmed.length > MAX_AUDIT_REASON_LENGTH ? trimmed.slice(0, MAX_AUDIT_REASON_LENGTH) : trimmed;
}

export function recordAdminAudit(db: AdminAuditDbClient, input: RecordAdminAuditInput) {
  return db.adminAuditLog.create({
    data: {
      adminId: input.adminId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      reason: normalizeAuditReason(input.reason),
      metadata: input.metadata,
    },
    include: {
      admin: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
    },
  });
}

export function getAdminAuditLogs(
  entityType: AdminAuditEntityType,
  entityId: string,
  limit: number = 30,
) {
  return prisma.adminAuditLog.findMany({
    where: { entityType, entityId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      reason: true,
      metadata: true,
      createdAt: true,
      admin: {
        select: {
          id: true,
          fullName: true,
          email: true,
        },
      },
    },
  });
}
