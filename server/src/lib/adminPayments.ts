import { once } from "node:events";
import { PaymentMethod, PaymentStatus, type Prisma } from "@prisma/client";
import type { Request, Response } from "express";
import { z } from "zod";
import { recordAdminAudit } from "./adminAudit";
import { invalidateAdminOverviewCache } from "./adminOverview";
import { parseAdminSearchQuery, parseDhakaDateBounds } from "./adminSearch";
import { DAY_MS, DHAKA_OFFSET_MS, dhakaDayKey, startOfTodayInDhaka } from "./dhakaTime";
import { createNotification } from "./notifications";
import { paginateResults, paginationArgs, paginationQuerySchema } from "./pagination";
import { processGreenPointsForPickup } from "./paymentRewards";
import { prisma } from "./prisma";
import { formatOrderNumber } from "./orderCode";

export const ADMIN_PAYMENT_METHOD_FILTERS = ["ONLINE", "COD", "NOT_SELECTED"] as const;
export type AdminPaymentMethodFilter = (typeof ADMIN_PAYMENT_METHOD_FILTERS)[number];

export const adminPaymentsQuerySchema = paginationQuerySchema.extend({
  limit: z.coerce.number().min(1).max(100).default(30),
  search: z.string().trim().max(200).optional(),
  status: z.nativeEnum(PaymentStatus).optional(),
  paymentMethod: z.enum(ADMIN_PAYMENT_METHOD_FILTERS).optional(),
  disputed: z.enum(["true", "false"]).optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
});
export type AdminPaymentsQuery = z.infer<typeof adminPaymentsQuerySchema>;

export const adminPaymentsExportQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  status: z.nativeEnum(PaymentStatus).optional(),
  paymentMethod: z.enum(ADMIN_PAYMENT_METHOD_FILTERS).optional(),
  disputed: z.enum(["true", "false"]).optional(),
  dateFrom: z.string().trim().optional(),
  dateTo: z.string().trim().optional(),
});
export type AdminPaymentsExportQuery = z.infer<typeof adminPaymentsExportQuerySchema>;

export const resolveCashDisputeSchema = z.object({
  action: z.enum(["MARK_PAID", "REOPEN"]),
  reason: z.string().trim().max(500).optional(),
});
export type ResolveCashDisputeInput = z.infer<typeof resolveCashDisputeSchema>;

export const MAX_CSV_EXPORT_DAYS = 90;
const DEFAULT_CSV_EXPORT_DAYS = 30;
const CSV_BATCH_SIZE = 200;
const MAX_CSV_EXPORT_ROWS = 50_000;

const FORMULA_INJECTION_RE = /^[=+\-@\t\r]/;

/**
 * Escapes a single CSV cell according to RFC 4180 and neutralizes spreadsheet
 * formula injection by prefixing cells starting with `=`, `+`, `-`, `@`, `\t`,
 * or `\r` with a single quote `'`.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = value instanceof Date ? value.toISOString() : String(value);
  if (FORMULA_INJECTION_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatDhakaDateTimeCsv(date: Date | null | undefined): string {
  if (!date) return "";
  return new Date(date.getTime() + DHAKA_OFFSET_MS)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}

/**
 * Validates and bounds an export date range in Asia/Dhaka calendar days.
 * Defaults missing endpoints to a 30-day window ending today and rejects
 * ranges exceeding 90 days to protect the database from full-table exports.
 */
export function validateExportDateRange(
  dateFrom?: string,
  dateTo?: string,
  nowMs: number = Date.now(),
):
  | { ok: true; gte: Date; lt: Date; fromLabel: string; toLabel: string }
  | { ok: false; message: string } {
  const todayStart = startOfTodayInDhaka(nowMs);
  const tomorrowStart = new Date(todayStart.getTime() + DAY_MS);

  if (!dateFrom && !dateTo) {
    const gte = new Date(todayStart.getTime() - (DEFAULT_CSV_EXPORT_DAYS - 1) * DAY_MS);
    return {
      ok: true,
      gte,
      lt: tomorrowStart,
      fromLabel: dhakaDayKey(gte),
      toLabel: dhakaDayKey(todayStart),
    };
  }

  const parsed = parseDhakaDateBounds(dateFrom, dateTo);
  if (parsed.invalid) {
    return { ok: false, message: "Invalid export date range filter." };
  }

  const lt = parsed.lt ?? tomorrowStart;
  const gte =
    parsed.gte ?? new Date(lt.getTime() - DEFAULT_CSV_EXPORT_DAYS * DAY_MS);

  if (gte.getTime() >= lt.getTime()) {
    return { ok: false, message: "Start date must be on or before end date." };
  }

  if (lt.getTime() - gte.getTime() > MAX_CSV_EXPORT_DAYS * DAY_MS) {
    return {
      ok: false,
      message: `CSV export is limited to a maximum ${MAX_CSV_EXPORT_DAYS}-day date range.`,
    };
  }

  return {
    ok: true,
    gte,
    lt,
    fromLabel: dhakaDayKey(gte),
    toLabel: dhakaDayKey(new Date(lt.getTime() - DAY_MS)),
  };
}

export function buildPaymentMethodWhere(
  filter: AdminPaymentMethodFilter,
): Prisma.PaymentWhereInput {
  if (filter === "ONLINE") {
    return {
      paymentMethod: {
        in: [PaymentMethod.SSLCOMMERZ, PaymentMethod.CARD, PaymentMethod.MOBILE_BANKING],
      },
    };
  }
  if (filter === "COD") {
    return { paymentMethod: { in: [PaymentMethod.COD, PaymentMethod.CASH] } };
  }
  return { paymentMethod: PaymentMethod.NOT_SELECTED };
}

async function resolvePaymentSearchFilter(
  search: string,
): Promise<Prisma.PaymentWhereInput | null> {
  const parsed = parseAdminSearchQuery(search);
  if (!parsed.raw) return null;

  const orClauses: Prisma.PaymentWhereInput[] = [];

  if (parsed.exactId) {
    orClauses.push({ id: parsed.exactId });
    orClauses.push({ pickupId: parsed.exactId });
  } else if (parsed.shortOrderCode) {
    // Reuses functional B-tree index PickupRequest_orderCode_idx for #XXXXXX codes.
    const matches = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM "PickupRequest"
      WHERE UPPER(RIGHT("id", 6)) = ${parsed.shortOrderCode}
      LIMIT 25
    `;
    if (matches.length > 0) {
      orClauses.push({ pickupId: { in: matches.map((m) => m.id) } });
    }
    orClauses.push({ id: { endsWith: parsed.shortOrderCode.toLowerCase() } });
  }

  if (parsed.phoneVariants.length > 0) {
    const phoneOr = parsed.phoneVariants.map((prefix) => ({ phone: { startsWith: prefix } }));
    orClauses.push({ customer: { OR: phoneOr } });
    orClauses.push({ payer: { OR: phoneOr } });
  }

  if (parsed.textQuery) {
    const q = parsed.textQuery;
    orClauses.push({ transactionId: { contains: q, mode: "insensitive" } });
    orClauses.push({ customer: { fullName: { contains: q, mode: "insensitive" } } });
    orClauses.push({ customer: { email: { contains: q, mode: "insensitive" } } });
    orClauses.push({ payer: { fullName: { contains: q, mode: "insensitive" } } });
    orClauses.push({ payer: { email: { contains: q, mode: "insensitive" } } });
  }

  if (orClauses.length === 0) {
    return { id: "__no_matching_payment__" };
  }

  return { OR: orClauses };
}

const adminPaymentSelect = {
  id: true,
  pickupId: true,
  customerId: true,
  payerId: true,
  amount: true,
  paymentMethod: true,
  status: true,
  transactionId: true,
  cashDisputedAt: true,
  cashRejectionCount: true,
  createdAt: true,
  updatedAt: true,
  customer: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
    },
  },
  payer: {
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
    },
  },
  pickup: {
    select: {
      id: true,
      status: true,
      serviceArea: true,
      completedAt: true,
    },
  },
} satisfies Prisma.PaymentSelect;

async function buildPaymentsWhere(params: {
  search?: string;
  status?: PaymentStatus;
  paymentMethod?: AdminPaymentMethodFilter;
  disputed?: "true" | "false";
  dateGte?: Date;
  dateLt?: Date;
}): Promise<Prisma.PaymentWhereInput> {
  const andClauses: Prisma.PaymentWhereInput[] = [];

  if (params.status) {
    andClauses.push({ status: params.status });
  }

  if (params.paymentMethod) {
    andClauses.push(buildPaymentMethodWhere(params.paymentMethod));
  }

  if (params.disputed === "true") {
    andClauses.push({
      cashDisputedAt: { not: null },
      status: { not: PaymentStatus.COMPLETED },
    });
  } else if (params.disputed === "false") {
    andClauses.push({ cashDisputedAt: null });
  }

  if (params.dateGte || params.dateLt) {
    andClauses.push({
      createdAt: {
        ...(params.dateGte ? { gte: params.dateGte } : {}),
        ...(params.dateLt ? { lt: params.dateLt } : {}),
      },
    });
  }

  if (params.search) {
    const searchFilter = await resolvePaymentSearchFilter(params.search);
    if (searchFilter) andClauses.push(searchFilter);
  }

  return andClauses.length > 0 ? { AND: andClauses } : {};
}

export async function listAdminPayments(query: AdminPaymentsQuery) {
  const dateBounds = parseDhakaDateBounds(query.dateFrom, query.dateTo);
  if (dateBounds.invalid) {
    return {
      ok: false as const,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Invalid date range filter.",
    };
  }

  const where = await buildPaymentsWhere({
    search: query.search,
    status: query.status,
    paymentMethod: query.paymentMethod,
    disputed: query.disputed,
    dateGte: dateBounds.gte,
    dateLt: dateBounds.lt,
  });

  const rowsPromise = prisma.payment.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...paginationArgs(query),
    select: adminPaymentSelect,
  });

  // Compute filtered SQL summary only on page 1; cursor loads skip redundant aggregates.
  const summaryPromise = query.cursor
    ? Promise.resolve(null)
    : Promise.all([
        prisma.payment.count({ where }),
        prisma.payment.aggregate({
          where: { AND: [where, { status: PaymentStatus.COMPLETED }] },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        prisma.payment.aggregate({
          where: { AND: [where, { status: PaymentStatus.PENDING }] },
          _sum: { amount: true },
          _count: { _all: true },
        }),
        prisma.payment.count({
          where: {
            AND: [
              where,
              { cashDisputedAt: { not: null }, status: { not: PaymentStatus.COMPLETED } },
            ],
          },
        }),
      ]).then(([totalCount, completedAgg, pendingAgg, openDisputesCount]) => ({
        totalCount,
        completedCount: completedAgg._count._all,
        completedBdt: Math.round((completedAgg._sum.amount ?? 0) * 100) / 100,
        pendingCount: pendingAgg._count._all,
        pendingBdt: Math.round((pendingAgg._sum.amount ?? 0) * 100) / 100,
        openDisputesCount,
      }));

  const [rows, summary] = await Promise.all([rowsPromise, summaryPromise]);
  const { items, nextCursor } = paginateResults(rows, query.limit);

  return {
    ok: true as const,
    items,
    nextCursor,
    summary,
  };
}

export async function streamAdminPaymentsCsv(
  req: Request,
  res: Response,
  query: AdminPaymentsExportQuery,
): Promise<{ ok: true } | { ok: false; status: number; code: string; message: string }> {
  const range = validateExportDateRange(query.dateFrom, query.dateTo);
  if (!range.ok) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: range.message,
    };
  }

  const where = await buildPaymentsWhere({
    search: query.search,
    status: query.status,
    paymentMethod: query.paymentMethod,
    disputed: query.disputed,
    dateGte: range.gte,
    dateLt: range.lt,
  });

  let clientClosed = false;
  req.on("close", () => {
    clientClosed = true;
  });

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="circuvo-payments-${range.fromLabel}_to_${range.toLabel}.csv"`,
  );
  res.setHeader("Cache-Control", "no-store");

  const headerLine = [
    "Payment ID",
    "Order Code",
    "Pickup ID",
    "Created (Asia/Dhaka)",
    "Status",
    "Method",
    "Amount (BDT)",
    "Household Name",
    "Household Phone",
    "Household Email",
    "Collector Name",
    "Collector Phone",
    "Collector Email",
    "Transaction ID",
    "Cash Disputed At (Asia/Dhaka)",
    "Cash Rejections",
  ]
    .map(escapeCsvCell)
    .join(",");

  // UTF-8 BOM ensures Excel handles Bangla script and BDT amounts without encoding artifacts.
  const writeChunk = async (chunk: string) => {
    if (clientClosed || res.destroyed) return;
    const canContinue = res.write(chunk);
    if (!canContinue) {
      await once(res, "drain");
    }
  };

  await writeChunk(`\uFEFF${headerLine}\r\n`);

  let cursorId: string | null = null;
  let exportedCount = 0;

  type AdminPaymentExportRow = Prisma.PaymentGetPayload<{ select: typeof adminPaymentSelect }>;

  while (exportedCount < MAX_CSV_EXPORT_ROWS && !clientClosed && !res.destroyed) {
    const batch: AdminPaymentExportRow[] = await prisma.payment.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: Math.min(CSV_BATCH_SIZE, MAX_CSV_EXPORT_ROWS - exportedCount),
      ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
      select: adminPaymentSelect,
    });

    if (batch.length === 0) break;

    const lines = batch.map((row) => {
      const orderCode = formatOrderNumber(row.pickupId);
      return [
        row.id,
        orderCode,
        row.pickupId ?? "",
        formatDhakaDateTimeCsv(row.createdAt),
        row.status,
        row.paymentMethod,
        row.amount.toFixed(2),
        row.customer.fullName,
        row.customer.phone ?? "",
        row.customer.email ?? "",
        row.payer.fullName,
        row.payer.phone ?? "",
        row.payer.email ?? "",
        row.transactionId ?? "",
        formatDhakaDateTimeCsv(row.cashDisputedAt),
        row.cashRejectionCount,
      ]
        .map(escapeCsvCell)
        .join(",");
    });

    await writeChunk(`${lines.join("\r\n")}\r\n`);
    exportedCount += batch.length;
    cursorId = batch[batch.length - 1].id;

    if (batch.length < CSV_BATCH_SIZE) break;
  }

  if (!res.destroyed) {
    res.end();
  }

  return { ok: true };
}

export async function resolveCashDispute(
  paymentId: string,
  adminId: string,
  input: ResolveCashDisputeInput,
) {
  const existing = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      pickupId: true,
      customerId: true,
      payerId: true,
      amount: true,
      paymentMethod: true,
      status: true,
      cashDisputedAt: true,
      cashRejectionCount: true,
    },
  });

  if (!existing) {
    return {
      ok: false as const,
      status: 404,
      code: "NOT_FOUND",
      message: "Payment not found.",
    };
  }

  if (existing.status === PaymentStatus.COMPLETED) {
    return {
      ok: false as const,
      status: 409,
      code: "ALREADY_PAID",
      message: "This payment is already marked completed.",
    };
  }

  if (!existing.cashDisputedAt) {
    return {
      ok: false as const,
      status: 409,
      code: "NO_ACTIVE_DISPUTE",
      message: "This payment does not have an open cash dispute.",
    };
  }

  const nextMethod =
    input.action === "MARK_PAID"
      ? existing.paymentMethod === PaymentMethod.NOT_SELECTED
        ? PaymentMethod.COD
        : existing.paymentMethod
      : PaymentMethod.NOT_SELECTED;

  const nextStatus =
    input.action === "MARK_PAID" ? PaymentStatus.COMPLETED : PaymentStatus.PENDING;

  const txResult = await prisma.$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: {
        id: paymentId,
        status: { not: PaymentStatus.COMPLETED },
        cashDisputedAt: { not: null },
      },
      data: {
        status: nextStatus,
        paymentMethod: nextMethod,
        cashDisputedAt: null,
      },
    });
    if (count !== 1) return null;

    const payment = await tx.payment.findUniqueOrThrow({
      where: { id: paymentId },
      select: adminPaymentSelect,
    });

    const auditLog = await recordAdminAudit(tx, {
      adminId,
      action:
        input.action === "MARK_PAID"
          ? "PAYMENT_DISPUTE_MARK_PAID"
          : "PAYMENT_DISPUTE_REOPEN",
      entityType: "PAYMENT",
      entityId: paymentId,
      reason: input.reason,
      metadata: {
        pickupId: existing.pickupId,
        amount: existing.amount,
        cashRejectionCount: existing.cashRejectionCount,
        previousStatus: existing.status,
      },
    });

    return { payment, auditLog };
  });

  if (!txResult) {
    return {
      ok: false as const,
      status: 409,
      code: "CONFLICT",
      message: "This cash dispute was updated just now. Refresh and try again.",
    };
  }

  if (input.action === "MARK_PAID" && existing.pickupId) {
    await processGreenPointsForPickup(existing.pickupId);
  }

  void invalidateAdminOverviewCache();

  const orderCode = formatOrderNumber(existing.pickupId);
  const note = input.reason?.trim() || null;

  if (input.action === "MARK_PAID") {
    void createNotification({
      userId: existing.customerId,
      type: "GENERIC",
      template: {
        kind: "CASH_DISPUTE_RESOLVED_HOUSEHOLD",
        orderCode,
        amount: existing.amount,
        action: "MARK_PAID",
        note,
      },
      relatedPickupRequestId: existing.pickupId ?? undefined,
    });
    void createNotification({
      userId: existing.payerId,
      type: "GENERIC",
      template: {
        kind: "CASH_DISPUTE_RESOLVED_COLLECTOR",
        orderCode,
        amount: existing.amount,
        action: "MARK_PAID",
        note,
      },
      relatedPickupRequestId: existing.pickupId ?? undefined,
    });
  } else {
    void createNotification({
      userId: existing.customerId,
      type: "GENERIC",
      template: {
        kind: "CASH_DISPUTE_RESOLVED_HOUSEHOLD",
        orderCode,
        amount: existing.amount,
        action: "REOPEN",
        note,
      },
      relatedPickupRequestId: existing.pickupId ?? undefined,
    });
    void createNotification({
      userId: existing.payerId,
      type: "GENERIC",
      template: {
        kind: "CASH_DISPUTE_RESOLVED_COLLECTOR",
        orderCode,
        amount: existing.amount,
        action: "REOPEN",
        note,
      },
      relatedPickupRequestId: existing.pickupId ?? undefined,
      emailPreference: "emailNotificationsEnabled",
    });
  }

  return {
    ok: true as const,
    payment: txResult.payment,
    auditLog: txResult.auditLog,
  };
}
