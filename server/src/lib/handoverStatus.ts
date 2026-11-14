import { HandoverStatus, Prisma } from "@prisma/client";

/**
 * Government handover lifecycle. PENDING = requested, ACCEPTED = received weight verified.
 * Material in any open status is still committed (not sellable elsewhere).
 */
export const OPEN_HANDOVER_STATUSES: HandoverStatus[] = [
  HandoverStatus.PENDING,
  HandoverStatus.UNDER_REVIEW,
  HandoverStatus.AUTHORIZED,
  HandoverStatus.SCHEDULED,
  HandoverStatus.IN_TRANSIT,
  HandoverStatus.RECEIVED,
  HandoverStatus.DISPUTED,
];

export const OPEN_HANDOVER_SQL = Prisma.sql`('PENDING','UNDER_REVIEW','AUTHORIZED','SCHEDULED','IN_TRANSIT','RECEIVED','DISPUTED')`;

/** Allowed manual moves (ACCEPTED/REJECTED go through the verify/reject actions). */
export const HANDOVER_TRANSITIONS: Partial<Record<HandoverStatus, HandoverStatus[]>> = {
  PENDING: ["UNDER_REVIEW", "AUTHORIZED"],
  UNDER_REVIEW: ["AUTHORIZED"],
  AUTHORIZED: ["SCHEDULED"],
  SCHEDULED: ["IN_TRANSIT", "RECEIVED"],
  IN_TRANSIT: ["RECEIVED", "DISPUTED"],
  RECEIVED: ["DISPUTED"],
  DISPUTED: ["RECEIVED"],
  ACCEPTED: ["CLOSED"],
  REJECTED: ["CLOSED"],
};

export function canMoveHandover(from: HandoverStatus, to: HandoverStatus): boolean {
  return HANDOVER_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isOpenHandover(status: HandoverStatus): boolean {
  return OPEN_HANDOVER_STATUSES.includes(status);
}
