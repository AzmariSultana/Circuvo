import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "./prisma";

export type AdminAuditDbClient = PrismaClient | Prisma.TransactionClient;

export type AdminAuditEntityType =
  | "PICKUP"
  | "COLLECTOR"
  | "DEALER"
  | "HOUSEHOLD"
  | "ADMIN"
  | "COMPLAINT"
  | "PAYMENT"
  | "WASTE_REVIEW"
  | "HANDOVER"
  | "SUPPORT_THREAD"
  | "SETTINGS"
  | "DEALER_TRANSACTION"
  | "PROGRAM"
  | "FACILITY"
  | "PARTNER"
  | "REPORT"
  | "CATEGORY"
  | "PRICE"
  | "INBOUND_REQUEST";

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
  | "COLLECTOR_REVOKE"
  | "DEALER_APPROVE"
  | "DEALER_REJECT"
  | "DEALER_REVOKE"
  | "DEALER_BAN"
  | "DEALER_UNBAN"
  | "HOUSEHOLD_BAN"
  | "HOUSEHOLD_UNBAN"
  | "ADMIN_BAN"
  | "COMPLAINT_STATUS_UPDATE"
  | "PAYMENT_DISPUTE_MARK_PAID"
  | "PAYMENT_DISPUTE_REOPEN"
  | "WASTE_REVIEW_APPROVE"
  | "WASTE_REVIEW_DISMISS"
  | "HANDOVER_ACCEPT"
  | "HANDOVER_REJECT"
  | "SUPPORT_THREAD_RESOLVE"
  | "SUPPORT_THREAD_REOPEN"
  | "DATA_SHARING_UPDATE"
  // Institutional / business actions (government officials, dealers)
  | "HANDOVER_STATUS_CHANGE"
  | "PROGRAM_CREATE"
  | "PROGRAM_UPDATE"
  | "FACILITY_CREATE"
  | "FACILITY_UPDATE"
  | "PARTNER_CREATE"
  | "PARTNER_UPDATE"
  | "REPORT_EXPORT"
  | "DEALER_OFFER_CREATE"
  | "DEALER_TRANSACTION_ACCEPT"
  | "DEALER_TRANSACTION_REJECT"
  | "DEALER_PROFILE_UPDATE"
  | "DEALER_INVENTORY_ADJUST"
  | "CATEGORY_SETTINGS_UPDATE"
  | "PRICE_UPDATE"
  | "PLATFORM_FEES_UPDATE"
  | "INBOUND_REQUEST_UPDATE"
  // Opening a person's private details (contact, address, money): who looked, and when.
  | "PERSON_VIEW"
  | "PERSON_CITY_UPDATE"
  // Call center
  | "PICKUP_ADMIN_ASSIGN"
  | "PHONE_ORDER_CREATE"
  | "PHONE_ORDER_WEIGHTS_CONFIRM";

export interface RecordAdminAuditInput {
  adminId: string;
  action: AdminAuditAction;
  entityType: AdminAuditEntityType;
  entityId: string;
  reason?: string | null;
  metadata?: Prisma.InputJsonValue;
  /** Role of the acting user; defaults to ADMIN for the admin portal. */
  actorRole?: string;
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
      actorRole: input.actorRole ?? "ADMIN",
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

/** Audit an institutional or business action by any signed-in user (never throws into the request). */
export function recordActorAudit(
  actor: { id: string; role: string },
  input: Omit<RecordAdminAuditInput, "adminId" | "actorRole">,
  db: AdminAuditDbClient = prisma,
) {
  return recordAdminAudit(db, { ...input, adminId: actor.id, actorRole: actor.role }).catch(() => undefined);
}
