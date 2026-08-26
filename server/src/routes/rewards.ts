import { Router } from "express";
import { GreenPointsTransactionType } from "@prisma/client";
import type { GreenPointsTransaction } from "@prisma/client";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { asyncHandler } from "../lib/asyncHandler";
import { sendData, sendError, sendPaginated } from "../lib/apiResponse";
import { prisma } from "../lib/prisma";
import { calculateMembershipLevel, getMembershipBadge } from "../lib/rewards";
import { claimPlatinumGiftSchema } from "./rewards.schemas";
import { paginationQuerySchema, paginationArgs, paginateResults } from "../lib/pagination";

export const rewardsRouter = Router();

function toGreenPointsTransactionSummary(txn: GreenPointsTransaction) {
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

rewardsRouter.get(
  "/balance",
  requireAuth,
  requireRole("USER"),
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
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
    const membershipLevel = calculateMembershipLevel(lifetimePoints);
    const membershipBadge = getMembershipBadge(membershipLevel);

    sendData(res, 200, {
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
  }),
);

rewardsRouter.get(
  "/history",
  requireAuth,
  requireRole("USER"),
  asyncHandler(async (req, res) => {
    const query = paginationQuerySchema.parse({
      cursor: req.query.cursor,
      limit: req.query.limit,
    });

    const greenPointsTransactions = await prisma.greenPointsTransaction.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
    });

    const { items, nextCursor } = paginateResults(greenPointsTransactions, query.limit);
    sendPaginated(res, 200, items.map(toGreenPointsTransactionSummary), nextCursor);
  }),
);

rewardsRouter.post(
  "/claim-gift",
  requireAuth,
  requireRole("USER"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const parsed = claimPlatinumGiftSchema.safeParse(req.body);
    if (!parsed.success) {
      sendError(res, 400, "VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid input");
      return;
    }
    const { gift } = parsed.data;

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      select: { greenPointsBalance: true, totalGreenPoints: true, giftClaimDate: true },
    });

    const lifetimePoints = Math.max(user.totalGreenPoints, user.greenPointsBalance);
    const membershipLevel = calculateMembershipLevel(lifetimePoints);

    if (membershipLevel !== "PLATINUM") {
      sendError(res, 403, "FORBIDDEN", "Only Platinum members can claim exclusive gifts.");
      return;
    }

    // Enforce 6-month rule
    if (user.giftClaimDate) {
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
      if (user.giftClaimDate > sixMonthsAgo) {
        sendError(res, 409, "NOT_ELIGIBLE", "You have already claimed a gift within the last 6 months.");
        return;
      }
    }

    const nextGiftEligibleDate = new Date();
    nextGiftEligibleDate.setMonth(nextGiftEligibleDate.getMonth() + 6);

    const updatedUser = await prisma.user.update({
      where: { id: req.user!.id },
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

    sendData(res, 200, {
      selectedGift: updatedUser.selectedGift,
      giftClaimDate: updatedUser.giftClaimDate,
      nextGiftEligibleDate: updatedUser.nextGiftEligibleDate,
      giftClaimed: updatedUser.giftClaimed,
    });
  }),
);

rewardsRouter.post(
  "/claim-discount",
  requireAuth,
  requireRole("USER"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      select: { greenPointsBalance: true, totalGreenPoints: true, lastDiscountClaimDate: true },
    });

    const lifetimePoints = Math.max(user.totalGreenPoints, user.greenPointsBalance);
    const membershipLevel = calculateMembershipLevel(lifetimePoints);

    if (membershipLevel !== "GOLD" && membershipLevel !== "PLATINUM") {
      sendError(res, 403, "FORBIDDEN", "Only Gold and Platinum members can claim Eco Shop discounts.");
      return;
    }

    // Enforce 6-month rule
    if (user.lastDiscountClaimDate) {
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
      if (user.lastDiscountClaimDate > sixMonthsAgo) {
        sendError(res, 409, "NOT_ELIGIBLE", "You have already claimed a discount within the last 6 months.");
        return;
      }
    }

    const nextDiscountEligibleDate = new Date();
    nextDiscountEligibleDate.setMonth(nextDiscountEligibleDate.getMonth() + 6);

    const updatedUser = await prisma.user.update({
      where: { id: req.user!.id },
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

    sendData(res, 200, {
      lastDiscountClaimDate: updatedUser.lastDiscountClaimDate,
      nextDiscountEligibleDate: updatedUser.nextDiscountEligibleDate,
      discountCouponClaimed: updatedUser.discountCouponClaimed,
    });
  }),
);

rewardsRouter.post(
  "/claim-tree-plantation",
  requireAuth,
  requireRole("USER"),
  requireCsrf,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.user!.id },
      select: {
        totalGreenPoints: true,
        greenPointsBalance: true,
        lastTreePlantationClaimDate: true,
        nextTreePlantationEligibleDate: true,
      }
    });

    const lifetimePoints = Math.max(user.totalGreenPoints, user.greenPointsBalance);
    const membershipLevel = calculateMembershipLevel(lifetimePoints);

    if (membershipLevel !== "PLATINUM") {
      sendError(res, 403, "FORBIDDEN", "Only Platinum members can claim Tree Plantation rewards.");
      return;
    }

    if (user.lastTreePlantationClaimDate) {
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
      if (user.lastTreePlantationClaimDate > sixMonthsAgo) {
        sendError(res, 409, "NOT_ELIGIBLE", "You have already claimed a tree plantation within the last 6 months.");
        return;
      }
    }

    const nextTreePlantationEligibleDate = new Date();
    nextTreePlantationEligibleDate.setMonth(nextTreePlantationEligibleDate.getMonth() + 6);

    const updatedUser = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        lastTreePlantationClaimDate: new Date(),
        nextTreePlantationEligibleDate,
        treePlantationClaimed: true,
      },
    });

    await prisma.greenPointsTransaction.create({
      data: {
        userId: req.user!.id,
        points: 0,
        type: "EARNED",
        category: "BONUS",
        description: "Tree Plantation Reward Claimed",
        basePoints: 0,
        bonusPoints: 0,
        totalPoints: 0,
      }
    });

    sendData(res, 200, {
      lastTreePlantationClaimDate: updatedUser.lastTreePlantationClaimDate,
      nextTreePlantationEligibleDate: updatedUser.nextTreePlantationEligibleDate,
      treePlantationClaimed: updatedUser.treePlantationClaimed,
    });
  })
);
