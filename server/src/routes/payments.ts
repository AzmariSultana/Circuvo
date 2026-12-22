import { Router, type Request, type Response } from "express";
import { feeFor, getPlatformFees } from "../lib/catalog";
import { PaymentMethod, PaymentStatus, PickupStatus, type Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler, type StringParams } from "../lib/asyncHandler";
import { processGreenPointsForPickup } from "../lib/paymentRewards";
import { sendData, sendPaginated, sendError } from "../lib/apiResponse";
import { sendValidationError } from "../lib/validationError";
import { formatOrderNumber } from "../lib/orderCode";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";
import { createNotification } from "../lib/notifications";
import { logger } from "../lib/logger";
import { env } from "../lib/env";
import { writeRateLimiter } from "../middleware/security";
import { calculateSmartPickupAmount } from "../lib/paymentCalculator";
import { invalidateAdminOverviewCache } from "../lib/adminOverview";
import { deriveGeneralArea } from "../lib/doorSafety";
// @ts-expect-error sslcommerz-lts types are incomplete
import SSLCommerzPayment from "sslcommerz-lts";

const router = Router();

// Public sandbox credentials are only ever used outside production; env.ts
// refuses to boot production without real ones.
const STORE_ID = env.SSLCOMMERZ_STORE_ID || "testbox";
const STORE_PASS = env.SSLCOMMERZ_STORE_PASS || "qwerty";
const gateway = () => new SSLCommerzPayment(STORE_ID, STORE_PASS, env.SSLCOMMERZ_IS_LIVE);

const pickupBodySchema = z.object({ pickupId: z.string().cuid() }).strict();

interface SSLCommerzInitResponse {
  GatewayPageURL?: string;
  gatewayPageURL?: string;
  GatewayPageUrl?: string;
}
interface SSLCommerzValidation {
  status?: string;
  tran_id?: string;
  amount?: string | number;
  currency?: string;
}

/**
 * Loads a COMPLETED pickup the caller collected and makes sure exactly one
 * Payment row exists for it (Payment.pickupId is unique). The amount is
 * re-derived from verified weights × accepted bid, never taken from the client.
 */
async function preparePayment(req: Request, res: Response) {
  const parsed = pickupBodySchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error);
    return null;
  }
  const { pickupId } = parsed.data;
  const payerId = req.user!.id;

  const pickup = await prisma.pickupRequest.findUnique({ where: { id: pickupId } });
  if (!pickup) {
    sendError(res, 404, "NOT_FOUND", "Pickup not found.");
    return null;
  }
  if (pickup.assignedCollectorId !== payerId) {
    sendError(res, 403, "FORBIDDEN", "Only the collector who completed this pickup can pay for it.");
    return null;
  }
  if (pickup.status !== PickupStatus.COMPLETED) {
    sendError(res, 409, "PICKUP_NOT_COMPLETED", "Payment opens once the household has accepted the weights.");
    return null;
  }

  const { amount, customerId } = await calculateSmartPickupAmount(pickupId);
  if (amount <= 0) {
    sendError(res, 409, "NOTHING_TO_PAY", "There is no payable amount for this pickup.");
    return null;
  }

  const existing = await prisma.payment.findUnique({ where: { pickupId } });
  if (existing?.status === PaymentStatus.COMPLETED) {
    sendError(res, 409, "ALREADY_PAID", "This pickup has already been paid.");
    return null;
  }

  const payment = await prisma.payment.upsert({
    where: { pickupId },
    create: { pickupId, customerId, payerId, amount, paymentMethod: PaymentMethod.NOT_SELECTED },
    update: { amount },
  });
  return { payment, pickup };
}

/** Marks a payment COMPLETED exactly once, then pays out Green Points. */
async function completePayment(paymentId: string, data: Prisma.PaymentUpdateManyMutationInput): Promise<boolean> {
  const { count } = await prisma.payment.updateMany({
    where: { id: paymentId, status: { not: PaymentStatus.COMPLETED } },
    data: { ...data, status: PaymentStatus.COMPLETED, cashDisputedAt: null },
  });
  if (count !== 1) return false;

  let payment = await prisma.payment.findUniqueOrThrow({ where: { id: paymentId } });
  const { householdFeePercent } = await getPlatformFees();
  const platformFeeBdt = feeFor(payment.amount, householdFeePercent);
  if (platformFeeBdt > 0) payment = await prisma.payment.update({ where: { id: paymentId }, data: { platformFeeBdt } });
  if (payment.pickupId) await processGreenPointsForPickup(payment.pickupId);
  void invalidateAdminOverviewCache();
  const orderCode = formatOrderNumber(payment.pickupId);
  void createNotification({
    userId: payment.customerId,
    type: "GENERIC",
    template: { kind: "PAYMENT_RECEIVED", orderCode, amount: payment.amount },
    relatedPickupRequestId: payment.pickupId ?? undefined,
  });
  return true;
}

// Collector → online payment via SSLCommerz.
router.post(
  "/initiate",
  requireAuth,
  requireRole("COLLECTOR"),
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const prepared = await preparePayment(req, res);
    if (!prepared) return;
    const { payment } = prepared;

    // A retry after a failed/cancelled attempt is a fresh, pending attempt.
    await prisma.payment.update({ where: { id: payment.id }, data: { paymentMethod: PaymentMethod.SSLCOMMERZ, status: PaymentStatus.PENDING } });

    const payer = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { fullName: true, email: true, phone: true, collectorProfile: { select: { serviceArea: true } } },
    });

    const apiResponse: SSLCommerzInitResponse = await gateway().init({
      total_amount: payment.amount,
      currency: "BDT",
      tran_id: payment.id,
      success_url: `${env.API_URL}/api/v1/payments/ssl-success`,
      fail_url: `${env.API_URL}/api/v1/payments/ssl-fail`,
      cancel_url: `${env.API_URL}/api/v1/payments/ssl-cancel`,
      ipn_url: `${env.API_URL}/api/v1/payments/ssl-ipn`,
      shipping_method: "NO",
      product_name: "Waste Collection Payment",
      product_category: "Service",
      product_profile: "non-physical-goods",
      cus_name: payer?.fullName || "Customer",
      cus_email: payer?.email || "customer@example.com",
      cus_add1: payer?.collectorProfile?.serviceArea || "Dhaka",
      cus_city: "Dhaka",
      cus_postcode: "1000",
      cus_country: "Bangladesh",
      cus_phone: payer?.phone || "01700000000",
    });

    const gatewayUrl = apiResponse.GatewayPageURL || apiResponse.gatewayPageURL || apiResponse.GatewayPageUrl;
    if (!gatewayUrl) {
      logger.error({ paymentId: payment.id }, "GatewayPageURL missing in SSLCommerz response");
      sendError(res, 502, "PAYMENT_INIT_FAILED", "The payment gateway is unavailable. Please try again.");
      return;
    }
    sendData(res, 200, { gatewayUrl });
  }),
);

// Collector → "I paid cash". Stays PENDING until the household confirms they
// actually received the money; only then does it complete and award points.
router.post(
  "/cod",
  requireAuth,
  requireRole("COLLECTOR"),
  writeRateLimiter,
  requireCsrf,
  asyncHandler(async (req, res) => {
    const prepared = await preparePayment(req, res);
    if (!prepared) return;
    const { payment } = prepared;

    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: { paymentMethod: PaymentMethod.COD, status: PaymentStatus.PENDING },
    });

    const codOrderCode = formatOrderNumber(payment.pickupId);
    void createNotification({
      userId: payment.customerId,
      type: "GENERIC",
      template: { kind: "CASH_PAYMENT_CLAIM", orderCode: codOrderCode, amount: payment.amount },
      relatedPickupRequestId: payment.pickupId ?? undefined,
    });

    sendData(res, 200, { payment: updated, awaitingConfirmation: true });
  }),
);

/** Household answers a collector's cash claim: received (completes) or not received (reopens). */
async function loadCashClaim(req: Request<StringParams>, res: Response) {
  const payment = await prisma.payment.findUnique({ where: { pickupId: req.params.pickupId } });
  if (!payment || payment.customerId !== req.user!.id) {
    sendError(res, 404, "NOT_FOUND", "Payment not found.");
    return null;
  }
  if (payment.paymentMethod !== PaymentMethod.COD || payment.status !== PaymentStatus.PENDING) {
    sendError(res, 409, "NOT_AWAITING_CONFIRMATION", "This payment is not waiting for your confirmation.");
    return null;
  }
  return payment;
}

router.post(
  "/:pickupId/confirm-cash",
  requireAuth,
  requireRole("USER"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const payment = await loadCashClaim(req, res);
    if (!payment) return;
    await completePayment(payment.id, {});
    const cashConfirmCode = formatOrderNumber(payment.pickupId);
    void createNotification({
      userId: payment.payerId,
      type: "GENERIC",
      template: { kind: "CASH_PAYMENT_CONFIRMED", orderCode: cashConfirmCode },
      relatedPickupRequestId: payment.pickupId ?? undefined,
    });
    sendData(res, 200, { success: true });
  }),
);

router.post(
  "/:pickupId/reject-cash",
  requireAuth,
  requireRole("USER"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const payment = await loadCashClaim(req, res);
    if (!payment) return;
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        paymentMethod: PaymentMethod.NOT_SELECTED,
        cashDisputedAt: new Date(),
        cashRejectionCount: { increment: 1 },
      },
    });
    void invalidateAdminOverviewCache();
    const cashRejectCode = formatOrderNumber(payment.pickupId);
    void createNotification({
      userId: payment.payerId,
      type: "GENERIC",
      template: { kind: "CASH_PAYMENT_REJECTED", orderCode: cashRejectCode },
      relatedPickupRequestId: payment.pickupId ?? undefined,
    });
    sendData(res, 200, { success: true });
  }),
);

// ---------- SSLCommerz callbacks (no session: the gateway / browser posts here) ----------

const tranIdSchema = z.string().cuid();

/**
 * Never trust the POST body: ask SSLCommerz to confirm the transaction, then
 * check it is for this payment, in BDT, for the amount we charged.
 */
async function verifyAndComplete(tranId: string, valId: string): Promise<boolean> {
  const payment = await prisma.payment.findUnique({ where: { id: tranId } });
  if (!payment) return false;

  const v: SSLCommerzValidation = await gateway().validate({ val_id: valId });
  const ok =
    (v?.status === "VALID" || v?.status === "VALIDATED") &&
    v.tran_id === tranId &&
    v.currency === "BDT" &&
    Math.abs(Number(v.amount) - payment.amount) < 0.01;

  if (!ok) {
    logger.error({ tranId, status: v?.status, amount: v?.amount, expected: payment.amount }, "SSLCommerz validation mismatch");
    return false;
  }
  await completePayment(tranId, { transactionId: valId, paymentMethod: PaymentMethod.SSLCOMMERZ });
  return true;
}

async function redirectBack(res: Response, tranId: string | undefined, status: "success" | "fail" | "cancel" | "error") {
  let basePath = "/dashboard/money";
  if (tranId) {
    const payment = await prisma.payment.findUnique({ where: { id: tranId }, select: { payer: { select: { role: true } } } });
    if (payment?.payer.role === "COLLECTOR") basePath = "/collector/payment-history";
  }
  // 303 turns the gateway's POST into a GET on our app, no inline HTML/JS needed.
  res.redirect(303, `${env.APP_URL}${basePath}?status=${status}`);
}

router.post(
  "/ssl-success",
  asyncHandler(async (req, res) => {
    const tranId = tranIdSchema.safeParse(req.body?.tran_id);
    const valId = typeof req.body?.val_id === "string" ? req.body.val_id : "";
    if (!tranId.success || !valId) return redirectBack(res, undefined, "error");
    try {
      const ok = await verifyAndComplete(tranId.data, valId);
      return redirectBack(res, tranId.data, ok ? "success" : "fail");
    } catch (err) {
      logger.error({ err }, "Error processing ssl-success");
      return redirectBack(res, tranId.data, "error");
    }
  }),
);

/**
 * Fail/cancel carry no proof, so they can only move a still-PENDING online
 * attempt to FAILED/CANCELLED, never touch a completed or cash payment.
 * A spoofed call just means the collector clicks "pay" again.
 */
function failOrCancel(status: "FAILED" | "CANCELLED", label: "fail" | "cancel") {
  return asyncHandler(async (req, res) => {
    const tranId = tranIdSchema.safeParse(req.body?.tran_id);
    if (!tranId.success) return redirectBack(res, undefined, "error");
    await prisma.payment.updateMany({
      where: { id: tranId.data, status: PaymentStatus.PENDING, paymentMethod: PaymentMethod.SSLCOMMERZ },
      data: { status },
    });
    return redirectBack(res, tranId.data, label);
  });
}
router.post("/ssl-fail", failOrCancel(PaymentStatus.FAILED, "fail"));
router.post("/ssl-cancel", failOrCancel(PaymentStatus.CANCELLED, "cancel"));

router.post(
  "/ssl-ipn",
  asyncHandler(async (req, res) => {
    const tranId = tranIdSchema.safeParse(req.body?.tran_id);
    const valId = typeof req.body?.val_id === "string" ? req.body.val_id : "";
    if (tranId.success && valId && req.body?.status === "VALID") {
      await verifyAndComplete(tranId.data, valId);
    }
    res.status(200).send("OK");
  }),
);

// ---------- Read endpoints ----------

const partySelect = { select: { fullName: true, accountType: true } } as const;

router.get(
  "/history",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id: userId, role } = req.user!;
    const query = paginationQuerySchema.parse(req.query);
    const where: Prisma.PaymentWhereInput = role === "ADMIN" ? {} : { OR: [{ customerId: userId }, { payerId: userId }] };

    const payments = await prisma.payment.findMany({
      where,
      // Emails are only for admins; the two parties see names.
      include: {
        customer: role === "ADMIN" ? { select: { fullName: true, accountType: true, email: true } } : partySelect,
        payer: role === "ADMIN" ? { select: { fullName: true, accountType: true, email: true } } : partySelect,
        pickup: { select: { id: true, createdAt: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      ...paginationArgs(query),
    });
    const { items, nextCursor } = paginateResults(payments, query.limit);
    sendPaginated(res, 200, items, nextCursor);
  }),
);

router.get(
  "/receipt/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { id: userId, role } = req.user!;
    const payment = await prisma.payment.findFirst({
      where: { pickupId: req.params.id, status: PaymentStatus.COMPLETED },
      include: {
        customer: role === "ADMIN" ? { select: { fullName: true, accountType: true, email: true } } : partySelect,
        payer: role === "ADMIN" ? { select: { fullName: true, accountType: true, email: true } } : partySelect,
        pickup: {
          select: {
            id: true,
            createdAt: true,
            completedAt: true,
            serviceArea: true,
            pickupFormattedAddress: true,
          },
        },
      },
    });

    // Same 404 for "missing" and "not yours" so receipt ids can't be probed.
    if (!payment || (role !== "ADMIN" && payment.customerId !== userId && payment.payerId !== userId)) {
      sendError(res, 404, "NOT_FOUND", "No completed payment found for this pickup.");
      return;
    }

    const hideHouseholdStreet = role === "COLLECTOR" && payment.customerId !== userId;
    const responsePayment = payment.pickup
      ? {
          ...payment,
          pickup: {
            ...payment.pickup,
            serviceArea: deriveGeneralArea(
              payment.pickup.pickupFormattedAddress,
              payment.pickup.serviceArea,
            ),
            pickupFormattedAddress: hideHouseholdStreet ? null : payment.pickup.pickupFormattedAddress,
          },
        }
      : payment;

    sendData(res, 200, responsePayment);
  }),
);

export default router;
