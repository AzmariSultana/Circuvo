"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rewardsRouter = void 0;
const express_1 = require("express");
const client_1 = require("@prisma/client");
const rbac_1 = require("../lib/rbac");
const csrf_1 = require("../lib/csrf");
const asyncHandler_1 = require("../lib/asyncHandler");
const apiResponse_1 = require("../lib/apiResponse");
const prisma_1 = require("../lib/prisma");
const rewards_1 = require("../lib/rewards");
const rewards_schemas_1 = require("./rewards.schemas");
exports.rewardsRouter = (0, express_1.Router)();
const REWARDS_HISTORY_LIMIT = 50;
function toGreenPointsTransactionSummary(txn) {
    return {
        id: txn.id,
        pickupRequestId: txn.pickupRequestId,
        points: txn.points,
        type: txn.type,
        description: txn.description,
        basePoints: txn.basePoints,
        bonusPoints: txn.bonusPoints,
        totalPoints: txn.totalPoints,
        category: txn.category,
        rewardReason: txn.rewardReason,
        createdAt: txn.createdAt,
    };
}
function toMobileRechargeTransactionSummary(txn) {
    return {
        id: txn.id,
        operator: txn.operator,
        simType: txn.simType,
        phoneNumber: txn.phoneNumber,
        amountTaka: txn.amountTaka,
        pointsSpent: txn.pointsSpent,
        status: txn.status,
        createdAt: txn.createdAt,
    };
}
exports.rewardsRouter.get("/balance", rbac_1.requireAuth, (0, rbac_1.requireRole)("USER"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const user = await prisma_1.prisma.user.findUniqueOrThrow({
        where: { id: req.user.id },
        select: {
            greenPointsBalance: true,
            totalGreenPoints: true,
            lastDiscountClaimDate: true,
            nextDiscountEligibleDate: true,
            discountCouponClaimed: true,
            selectedGift: true,
            giftClaimDate: true,
            nextGiftEligibleDate: true,
            giftClaimed: true,
            lastTreePlantationClaimDate: true,
            nextTreePlantationEligibleDate: true,
            treePlantationClaimed: true,
            sustainabilityCertificateUrl: true,
        },
    });
    const lifetimePoints = Math.max(user.totalGreenPoints, user.greenPointsBalance);
    const membershipLevel = (0, rewards_1.calculateMembershipLevel)(lifetimePoints);
    const membershipBadge = (0, rewards_1.getMembershipBadge)(membershipLevel);
    (0, apiResponse_1.sendData)(res, 200, {
        greenPointsBalance: user.greenPointsBalance,
        totalGreenPoints: lifetimePoints,
        membershipLevel,
        membershipBadge,
        lastDiscountClaimDate: user.lastDiscountClaimDate,
        nextDiscountEligibleDate: user.nextDiscountEligibleDate,
        discountCouponClaimed: user.discountCouponClaimed,
        selectedGift: user.selectedGift,
        giftClaimDate: user.giftClaimDate,
        nextGiftEligibleDate: user.nextGiftEligibleDate,
        giftClaimed: user.giftClaimed,
        lastTreePlantationClaimDate: user.lastTreePlantationClaimDate,
        nextTreePlantationEligibleDate: user.nextTreePlantationEligibleDate,
        treePlantationClaimed: user.treePlantationClaimed,
        sustainabilityCertificateUrl: user.sustainabilityCertificateUrl,
    });
}));
exports.rewardsRouter.get("/history", rbac_1.requireAuth, (0, rbac_1.requireRole)("USER"), (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const [greenPointsTransactions, mobileRechargeTransactions] = await Promise.all([
        prisma_1.prisma.greenPointsTransaction.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: "desc" },
            take: REWARDS_HISTORY_LIMIT,
        }),
        prisma_1.prisma.mobileRechargeTransaction.findMany({
            where: { userId: req.user.id },
            orderBy: { createdAt: "desc" },
            take: REWARDS_HISTORY_LIMIT,
        }),
    ]);
    (0, apiResponse_1.sendData)(res, 200, {
        greenPointsTransactions: greenPointsTransactions.map(toGreenPointsTransactionSummary),
        mobileRechargeTransactions: mobileRechargeTransactions.map(toMobileRechargeTransactionSummary),
    });
}));
exports.rewardsRouter.post("/recharge", rbac_1.requireAuth, (0, rbac_1.requireRole)("USER"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = rewards_schemas_1.rechargeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { operator, simType, phoneNumber, amountTaka } = parsed.data;
    const pointsSpent = (0, rewards_1.calculatePointsForRecharge)(amountTaka);
    const user = await prisma_1.prisma.user.findUniqueOrThrow({
        where: { id: req.user.id },
        select: { greenPointsBalance: true, totalGreenPoints: true },
    });
    if (pointsSpent > user.greenPointsBalance) {
        (0, apiResponse_1.sendError)(res, 409, "INSUFFICIENT_POINTS", "You don't have enough Green Points for this recharge.");
        return;
    }
    if (!(0, rewards_1.isPhoneNumberValidForOperator)(phoneNumber, operator)) {
        const failedRecharge = await prisma_1.prisma.mobileRechargeTransaction.create({
            data: {
                userId: req.user.id,
                operator,
                simType,
                phoneNumber,
                amountTaka,
                pointsSpent,
                status: client_1.MobileRechargeStatus.FAILED,
            },
        });
        (0, apiResponse_1.sendData)(res, 200, {
            recharge: toMobileRechargeTransactionSummary(failedRecharge),
            greenPointsBalance: user.greenPointsBalance,
        });
        return;
    }
    const lifetimePoints = Math.max(user.totalGreenPoints, user.greenPointsBalance);
    const newMembershipLevel = (0, rewards_1.calculateMembershipLevel)(lifetimePoints);
    const newMembershipBadge = (0, rewards_1.getMembershipBadge)(newMembershipLevel);
    const result = await prisma_1.prisma.$transaction(async (tx) => {
        const deducted = await tx.user.updateMany({
            where: { id: req.user.id, greenPointsBalance: { gte: pointsSpent } },
            data: {
                greenPointsBalance: { decrement: pointsSpent },
            },
        });
        if (deducted.count === 0) {
            return null;
        }
        const greenPointsTransaction = await tx.greenPointsTransaction.create({
            data: {
                userId: req.user.id,
                points: pointsSpent,
                type: client_1.GreenPointsTransactionType.REDEEMED,
                description: `Mobile recharge — ${phoneNumber}`,
            },
        });
        const recharge = await tx.mobileRechargeTransaction.create({
            data: {
                userId: req.user.id,
                operator,
                simType,
                phoneNumber,
                amountTaka,
                pointsSpent,
                status: client_1.MobileRechargeStatus.SUCCESS,
                greenPointsTransactionId: greenPointsTransaction.id,
            },
        });
        const updatedUser = await tx.user.findUniqueOrThrow({
            where: { id: req.user.id },
            select: { greenPointsBalance: true },
        });
        return { recharge, greenPointsBalance: updatedUser.greenPointsBalance, membershipLevel: newMembershipLevel, membershipBadge: newMembershipBadge };
    });
    if (!result) {
        (0, apiResponse_1.sendError)(res, 409, "INSUFFICIENT_POINTS", "You don't have enough Green Points for this recharge.");
        return;
    }
    (0, apiResponse_1.sendData)(res, 200, {
        recharge: toMobileRechargeTransactionSummary(result.recharge),
        greenPointsBalance: result.greenPointsBalance,
        membershipLevel: result.membershipLevel,
        membershipBadge: result.membershipBadge,
    });
}));
exports.rewardsRouter.post("/claim-gift", rbac_1.requireAuth, (0, rbac_1.requireRole)("USER"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const parsed = rewards_schemas_1.claimPlatinumGiftSchema.safeParse(req.body);
    if (!parsed.success) {
        (0, apiResponse_1.sendError)(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
        return;
    }
    const { gift } = parsed.data;
    const user = await prisma_1.prisma.user.findUniqueOrThrow({
        where: { id: req.user.id },
        select: { greenPointsBalance: true, totalGreenPoints: true, giftClaimDate: true },
    });
    const lifetimePoints = Math.max(user.totalGreenPoints, user.greenPointsBalance);
    const membershipLevel = (0, rewards_1.calculateMembershipLevel)(lifetimePoints);
    if (membershipLevel !== "PLATINUM") {
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Only Platinum members can claim exclusive gifts.");
        return;
    }
    // Enforce 6-month rule
    if (user.giftClaimDate) {
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        if (user.giftClaimDate > sixMonthsAgo) {
            (0, apiResponse_1.sendError)(res, 409, "NOT_ELIGIBLE", "You have already claimed a gift within the last 6 months.");
            return;
        }
    }
    const nextGiftEligibleDate = new Date();
    nextGiftEligibleDate.setMonth(nextGiftEligibleDate.getMonth() + 6);
    const updatedUser = await prisma_1.prisma.user.update({
        where: { id: req.user.id },
        data: {
            selectedGift: gift,
            giftClaimDate: new Date(),
            nextGiftEligibleDate,
            giftClaimed: true,
        },
        select: {
            selectedGift: true,
            giftClaimDate: true,
            nextGiftEligibleDate: true,
            giftClaimed: true,
        },
    });
    (0, apiResponse_1.sendData)(res, 200, {
        selectedGift: updatedUser.selectedGift,
        giftClaimDate: updatedUser.giftClaimDate,
        nextGiftEligibleDate: updatedUser.nextGiftEligibleDate,
        giftClaimed: updatedUser.giftClaimed,
    });
}));
exports.rewardsRouter.post("/claim-discount", rbac_1.requireAuth, (0, rbac_1.requireRole)("USER"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const user = await prisma_1.prisma.user.findUniqueOrThrow({
        where: { id: req.user.id },
        select: { greenPointsBalance: true, totalGreenPoints: true, lastDiscountClaimDate: true },
    });
    const lifetimePoints = Math.max(user.totalGreenPoints, user.greenPointsBalance);
    const membershipLevel = (0, rewards_1.calculateMembershipLevel)(lifetimePoints);
    if (membershipLevel !== "GOLD" && membershipLevel !== "PLATINUM") {
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Only Gold and Platinum members can claim Eco Shop discounts.");
        return;
    }
    // Enforce 6-month rule
    if (user.lastDiscountClaimDate) {
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        if (user.lastDiscountClaimDate > sixMonthsAgo) {
            (0, apiResponse_1.sendError)(res, 409, "NOT_ELIGIBLE", "You have already claimed a discount within the last 6 months.");
            return;
        }
    }
    const nextDiscountEligibleDate = new Date();
    nextDiscountEligibleDate.setMonth(nextDiscountEligibleDate.getMonth() + 6);
    const updatedUser = await prisma_1.prisma.user.update({
        where: { id: req.user.id },
        data: {
            lastDiscountClaimDate: new Date(),
            nextDiscountEligibleDate,
            discountCouponClaimed: true,
        },
        select: {
            lastDiscountClaimDate: true,
            nextDiscountEligibleDate: true,
            discountCouponClaimed: true,
        },
    });
    (0, apiResponse_1.sendData)(res, 200, {
        lastDiscountClaimDate: updatedUser.lastDiscountClaimDate,
        nextDiscountEligibleDate: updatedUser.nextDiscountEligibleDate,
        discountCouponClaimed: updatedUser.discountCouponClaimed,
    });
}));
exports.rewardsRouter.post("/claim-tree-plantation", rbac_1.requireAuth, (0, rbac_1.requireRole)("USER"), csrf_1.requireCsrf, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const user = await prisma_1.prisma.user.findUniqueOrThrow({
        where: { id: req.user.id },
        select: {
            totalGreenPoints: true,
            greenPointsBalance: true,
            lastTreePlantationClaimDate: true,
            nextTreePlantationEligibleDate: true,
        }
    });
    const lifetimePoints = Math.max(user.totalGreenPoints, user.greenPointsBalance);
    const membershipLevel = (0, rewards_1.calculateMembershipLevel)(lifetimePoints);
    if (membershipLevel !== "PLATINUM") {
        (0, apiResponse_1.sendError)(res, 403, "FORBIDDEN", "Only Platinum members can claim Tree Plantation rewards.");
        return;
    }
    if (user.lastTreePlantationClaimDate) {
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        if (user.lastTreePlantationClaimDate > sixMonthsAgo) {
            (0, apiResponse_1.sendError)(res, 409, "NOT_ELIGIBLE", "You have already claimed a tree plantation within the last 6 months.");
            return;
        }
    }
    const nextTreePlantationEligibleDate = new Date();
    nextTreePlantationEligibleDate.setMonth(nextTreePlantationEligibleDate.getMonth() + 6);
    const updatedUser = await prisma_1.prisma.user.update({
        where: { id: req.user.id },
        data: {
            lastTreePlantationClaimDate: new Date(),
            nextTreePlantationEligibleDate,
            treePlantationClaimed: true,
        },
    });
    await prisma_1.prisma.greenPointsTransaction.create({
        data: {
            userId: req.user.id,
            points: 0,
            type: "EARNED",
            category: "BONUS",
            description: "Tree Plantation Reward Claimed",
            basePoints: 0,
            bonusPoints: 0,
            totalPoints: 0,
        }
    });
    (0, apiResponse_1.sendData)(res, 200, {
        lastTreePlantationClaimDate: updatedUser.lastTreePlantationClaimDate,
        nextTreePlantationEligibleDate: updatedUser.nextTreePlantationEligibleDate,
        treePlantationClaimed: updatedUser.treePlantationClaimed,
    });
}));
