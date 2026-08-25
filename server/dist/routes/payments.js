"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const rbac_1 = require("../lib/rbac");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const paymentRewards_1 = require("../lib/paymentRewards");
const apiResponse_1 = require("../lib/apiResponse");
const logger_1 = require("../lib/logger");
// @ts-expect-error sslcommerz-lts types are incomplete
const sslcommerz_lts_1 = __importDefault(require("sslcommerz-lts"));
const paymentCalculator_1 = require("../lib/paymentCalculator");
const router = (0, express_1.Router)();
const STORE_ID = process.env.SSLCOMMERZ_STORE_ID || "testbox";
const STORE_PASS = process.env.SSLCOMMERZ_STORE_PASS || "qwerty";
const IS_LIVE = process.env.SSLCOMMERZ_IS_LIVE === "true";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
const API_URL = process.env.API_URL || "http://localhost:4000";
const initiateSchema = zod_1.z.object({
    pickupId: zod_1.z.string().optional(),
});
const codSchema = zod_1.z.object({
    pickupId: zod_1.z.string().optional(),
});
router.post("/initiate", rbac_1.requireAuth, async (req, res) => {
    try {
        const parsed = initiateSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.issues });
        }
        const { pickupId } = parsed.data;
        if (!pickupId) {
            return res.status(400).json({ error: "BAD_REQUEST", message: "Provide pickupId" });
        }
        const payerId = req.user.id;
        let amount = 0;
        let customerId = "";
        if (pickupId) {
            const pickup = await prisma_1.prisma.pickupRequest.findUniqueOrThrow({ where: { id: pickupId } });
            if (pickup.status !== client_1.PickupStatus.COMPLETED) {
                return res.status(400).json({ error: "BAD_REQUEST", message: "Pickup is not COMPLETED" });
            }
            if (pickup.assignedCollectorId !== payerId) {
                return res.status(403).json({ error: "FORBIDDEN", message: "You are not the assigned collector" });
            }
            const data = await (0, paymentCalculator_1.calculateSmartPickupAmount)(pickupId);
            amount = data.amount;
            customerId = data.customerId;
        }
        if (amount <= 0) {
            return res.status(400).json({ error: "BAD_REQUEST", message: "Payment amount must be greater than 0" });
        }
        // Find the existing PENDING payment
        let existingPayment = await prisma_1.prisma.payment.findFirst({
            where: {
                OR: [
                    { pickupId: pickupId || undefined },
                ]
            },
            orderBy: { createdAt: 'desc' }
        });
        if (!existingPayment) {
            // Self-heal: create the missing payment record
            existingPayment = await prisma_1.prisma.payment.create({
                data: {
                    pickupId: pickupId || undefined,
                    customerId,
                    payerId,
                    amount,
                    paymentMethod: client_1.PaymentMethod.NOT_SELECTED,
                    status: client_1.PaymentStatus.PENDING,
                }
            });
        }
        if (existingPayment.status === "COMPLETED") {
            return res.status(400).json({ error: "BAD_REQUEST", message: "Payment already completed for this request." });
        }
        // Update existing payment
        const payment = await prisma_1.prisma.payment.update({
            where: { id: existingPayment.id },
            data: {
                paymentMethod: client_1.PaymentMethod.SSLCOMMERZ,
            }
        });
        // Generate SSLCommerz session
        const data = {
            total_amount: amount,
            currency: "BDT",
            tran_id: payment.id,
            success_url: `${API_URL}/api/v1/payments/ssl-success`,
            fail_url: `${API_URL}/api/v1/payments/ssl-fail`,
            cancel_url: `${API_URL}/api/v1/payments/ssl-cancel`,
            ipn_url: `${API_URL}/api/v1/payments/ssl-ipn`,
            shipping_method: "NO",
            product_name: "Waste Collection Payment",
            product_category: "Service",
            product_profile: "non-physical-goods",
            cus_name: "Customer",
            cus_email: "customer@example.com",
            cus_add1: "Dhaka",
            cus_city: "Dhaka",
            cus_postcode: "1000",
            cus_country: "Bangladesh",
            cus_phone: "01700000000",
        };
        const sslcz = new sslcommerz_lts_1.default(STORE_ID, STORE_PASS, IS_LIVE);
        logger_1.logger.info({ requestData: data }, "Sending SSLCommerz init request");
        sslcz.init(data).then((apiResponse) => {
            logger_1.logger.info({ sslczResponse: apiResponse }, "SSLCommerz init response");
            const GatewayPageURL = apiResponse.GatewayPageURL || apiResponse.gatewayPageURL || apiResponse.GatewayPageUrl;
            if (!GatewayPageURL) {
                logger_1.logger.error({ apiResponse }, "GatewayPageURL missing in SSLCommerz response");
                return (0, apiResponse_1.sendError)(res, 500, "PAYMENT_INIT_FAILED", "Invalid response from payment gateway.");
            }
            return (0, apiResponse_1.sendData)(res, 200, { gatewayUrl: GatewayPageURL });
        }).catch((err) => {
            logger_1.logger.error({ err }, "SSLCommerz init error");
            const message = err instanceof Error ? err.message : "Failed to initialize SSLCommerz payment";
            return (0, apiResponse_1.sendError)(res, 500, "INTERNAL_SERVER_ERROR", message);
        });
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Failed to initialize payment";
        res.status(500).json({ error: "INTERNAL_SERVER_ERROR", message });
    }
});
router.post("/cod", rbac_1.requireAuth, async (req, res) => {
    try {
        const parsed = codSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.issues });
        }
        const { pickupId } = parsed.data;
        if (!pickupId) {
            return res.status(400).json({ error: "BAD_REQUEST", message: "Provide pickupId" });
        }
        const payerId = req.user.id;
        let amount = 0;
        let customerId = "";
        if (pickupId) {
            const pickup = await prisma_1.prisma.pickupRequest.findUniqueOrThrow({ where: { id: pickupId } });
            if (pickup.status !== client_1.PickupStatus.COMPLETED) {
                return res.status(400).json({ error: "BAD_REQUEST", message: "Pickup is not COMPLETED" });
            }
            if (pickup.assignedCollectorId !== payerId) {
                return res.status(403).json({ error: "FORBIDDEN", message: "You are not the assigned collector" });
            }
            const data = await (0, paymentCalculator_1.calculateSmartPickupAmount)(pickupId);
            amount = data.amount;
            customerId = data.customerId;
        }
        // Find the existing PENDING payment
        let existingPayment = await prisma_1.prisma.payment.findFirst({
            where: {
                OR: [
                    { pickupId: pickupId || undefined },
                ]
            },
            orderBy: { createdAt: 'desc' }
        });
        if (!existingPayment) {
            // Self-heal: create the missing payment record
            existingPayment = await prisma_1.prisma.payment.create({
                data: {
                    pickupId: pickupId || undefined,
                    customerId,
                    payerId,
                    amount,
                    paymentMethod: client_1.PaymentMethod.NOT_SELECTED,
                    status: client_1.PaymentStatus.PENDING,
                }
            });
        }
        if (existingPayment.status === "COMPLETED") {
            return res.status(400).json({ error: "BAD_REQUEST", message: "Payment already completed for this request." });
        }
        const payment = await prisma_1.prisma.payment.update({
            where: { id: existingPayment.id },
            data: {
                paymentMethod: client_1.PaymentMethod.COD,
                status: client_1.PaymentStatus.COMPLETED,
            }
        });
        // Process Green Points for smart pickup
        if (pickupId) {
            await (0, paymentRewards_1.processGreenPointsForPickup)(pickupId);
        }
        res.json({ message: "COD Payment Recorded", payment });
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Failed to record COD payment";
        res.status(500).json({ error: "INTERNAL_SERVER_ERROR", message });
    }
});
// Helper to get correct redirect URL based on payer role
async function getRedirectUrl(tran_id, status) {
    try {
        const payment = await prisma_1.prisma.payment.findUnique({
            where: { id: tran_id },
            include: { payer: true }
        });
        if (!payment)
            return `${APP_URL}/dashboard/payments?status=${status}`;
        const { role } = payment.payer;
        let basePath = "/dashboard/payments";
        if (role === "COLLECTOR")
            basePath = "/collector/payment-history";
        return `${APP_URL}${basePath}?status=${status}`;
    }
    catch {
        return `${APP_URL}/dashboard/payments?status=${status}`;
    }
}
// SSLCommerz Webhooks (these do not use requireAuth since SSLCommerz calls them)
router.post("/ssl-success", async (req, res) => {
    const { tran_id, val_id } = req.body;
    logger_1.logger.info({ body: req.body }, "Received ssl-success webhook");
    try {
        const sslcz = new sslcommerz_lts_1.default(STORE_ID, STORE_PASS, IS_LIVE);
        const validationData = await sslcz.validate({ val_id });
        logger_1.logger.info({ validationData }, "SSLCommerz validation response");
        if (validationData?.status === "VALID" || validationData?.status === "VALIDATED") {
            const payment = await prisma_1.prisma.payment.findUniqueOrThrow({ where: { id: tran_id } });
            if (payment.status !== client_1.PaymentStatus.COMPLETED) {
                await prisma_1.prisma.payment.update({
                    where: { id: tran_id },
                    data: { status: client_1.PaymentStatus.COMPLETED, transactionId: val_id },
                });
                if (payment.pickupId) {
                    await (0, paymentRewards_1.processGreenPointsForPickup)(payment.pickupId);
                }
            }
            const redirectUrl = await getRedirectUrl(tran_id, "success");
            return res.send(`<html><head><meta http-equiv="refresh" content="0; url=${redirectUrl}"></head><body><script>window.location.href="${redirectUrl}";</script><p>Redirecting to Circuvo...</p></body></html>`);
        }
        else {
            logger_1.logger.error({ validationData }, "SSLCommerz validation failed");
            const redirectUrl = await getRedirectUrl(tran_id, "fail");
            return res.send(`<html><head><meta http-equiv="refresh" content="0; url=${redirectUrl}"></head><body><script>window.location.href="${redirectUrl}";</script><p>Redirecting to Circuvo...</p></body></html>`);
        }
    }
    catch (err) {
        logger_1.logger.error({ err }, "Error processing ssl-success");
        res.send(`<html><head><meta http-equiv="refresh" content="0; url=${APP_URL}/dashboard/payments?status=error"></head><body><script>window.location.href="${APP_URL}/dashboard/payments?status=error";</script><p>Redirecting to Circuvo...</p></body></html>`);
    }
});
router.post("/ssl-fail", async (req, res) => {
    const { tran_id } = req.body;
    logger_1.logger.info({ body: req.body }, "Received ssl-fail webhook");
    try {
        await prisma_1.prisma.payment.update({
            where: { id: tran_id },
            data: { status: client_1.PaymentStatus.FAILED },
        });
        const redirectUrl = await getRedirectUrl(tran_id, "fail");
        res.send(`<html><head><meta http-equiv="refresh" content="0; url=${redirectUrl}"></head><body><script>window.location.href="${redirectUrl}";</script><p>Redirecting to Circuvo...</p></body></html>`);
    }
    catch (err) {
        logger_1.logger.error({ err }, "Error processing ssl-fail");
        res.send(`<html><head><meta http-equiv="refresh" content="0; url=${APP_URL}/dashboard/payments?status=error"></head><body><script>window.location.href="${APP_URL}/dashboard/payments?status=error";</script><p>Redirecting to Circuvo...</p></body></html>`);
    }
});
router.post("/ssl-cancel", async (req, res) => {
    const { tran_id } = req.body;
    logger_1.logger.info({ body: req.body }, "Received ssl-cancel webhook");
    try {
        await prisma_1.prisma.payment.update({
            where: { id: tran_id },
            data: { status: client_1.PaymentStatus.CANCELLED },
        });
        const redirectUrl = await getRedirectUrl(tran_id, "cancel");
        res.send(`<html><head><meta http-equiv="refresh" content="0; url=${redirectUrl}"></head><body><script>window.location.href="${redirectUrl}";</script><p>Redirecting to Circuvo...</p></body></html>`);
    }
    catch (err) {
        logger_1.logger.error({ err }, "Error processing ssl-cancel");
        res.send(`<html><head><meta http-equiv="refresh" content="0; url=${APP_URL}/dashboard/payments?status=error"></head><body><script>window.location.href="${APP_URL}/dashboard/payments?status=error";</script><p>Redirecting to Circuvo...</p></body></html>`);
    }
});
router.post("/ssl-ipn", async (req, res) => {
    const { tran_id, status, val_id } = req.body;
    logger_1.logger.info({ body: req.body }, "Received ssl-ipn webhook");
    try {
        if (status === "VALID") {
            const payment = await prisma_1.prisma.payment.findUniqueOrThrow({ where: { id: tran_id } });
            if (payment.status !== client_1.PaymentStatus.COMPLETED) {
                await prisma_1.prisma.payment.update({
                    where: { id: tran_id },
                    data: { status: client_1.PaymentStatus.COMPLETED, transactionId: val_id },
                });
                if (payment.pickupId) {
                    await (0, paymentRewards_1.processGreenPointsForPickup)(payment.pickupId);
                }
            }
        }
        res.status(200).send("OK");
    }
    catch {
        res.status(500).send("Error processing IPN");
    }
});
// History Endpoint
router.get("/history", rbac_1.requireAuth, async (req, res) => {
    try {
        const userId = req.user.id;
        const userRole = req.user.role;
        let whereClause = {
            OR: [
                { customerId: userId },
                { payerId: userId }
            ]
        };
        if (userRole === "ADMIN") {
            whereClause = {};
        }
        const payments = await prisma_1.prisma.payment.findMany({
            where: whereClause,
            include: {
                customer: { select: { fullName: true, accountType: true, email: true } },
                payer: { select: { fullName: true, accountType: true, email: true } },
                pickup: { select: { id: true, createdAt: true } },
            },
            orderBy: { createdAt: "desc" }
        });
        (0, apiResponse_1.sendData)(res, 200, payments);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Failed to fetch payment history";
        (0, apiResponse_1.sendError)(res, 500, "INTERNAL_SERVER_ERROR", message);
    }
});
// Receipt Endpoint
router.get("/receipt/:id", rbac_1.requireAuth, async (req, res) => {
    try {
        const { id } = req.params;
        const { type } = req.query; // 'bulk' or 'smart'
        const userId = req.user.id;
        const userRole = req.user.role;
        let payment;
        payment = await prisma_1.prisma.payment.findFirst({
            where: { pickupId: id, status: client_1.PaymentStatus.COMPLETED },
            include: {
                customer: { select: { fullName: true, accountType: true, email: true } },
                payer: { select: { fullName: true, accountType: true, email: true } },
                pickup: true
            }
        });
        if (!payment) {
            (0, apiResponse_1.sendError)(res, 404, "NOT_FOUND", "No completed payment found for this pickup.");
            return;
        }
        // Auth check - must be customer, payer, or admin
        if (userRole !== "ADMIN" && payment.customerId !== userId && payment.payerId !== userId) {
            (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Not authorized to view this receipt.");
            return;
        }
        (0, apiResponse_1.sendData)(res, 200, payment);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Failed to fetch receipt";
        (0, apiResponse_1.sendError)(res, 500, "INTERNAL_SERVER_ERROR", message);
    }
});
exports.default = router;
