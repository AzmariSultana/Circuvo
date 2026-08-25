"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.referralsRouter = void 0;
const express_1 = require("express");
const node_crypto_1 = require("node:crypto");
const rbac_1 = require("../lib/rbac");
const asyncHandler_1 = require("../lib/asyncHandler");
const prisma_1 = require("../lib/prisma");
const apiResponse_1 = require("../lib/apiResponse");
exports.referralsRouter = (0, express_1.Router)();
exports.referralsRouter.get("/dashboard", rbac_1.requireAuth, (0, asyncHandler_1.asyncHandler)(async (req, res) => {
    const userId = req.user.id;
    const user = await prisma_1.prisma.user.findUnique({
        where: { id: userId },
        select: {
            referralCode: true,
            successfulReferrals: true,
            referralPointsEarned: true,
            milestonesClaimed: true,
            fullName: true,
        },
    });
    if (!user) {
        throw new Error("User not found");
    }
    if (!user.referralCode) {
        const newReferralCode = `${user.fullName.split(' ')[0].replace(/[^A-Za-z]/g, '').substring(0, 4).toUpperCase()}${(0, node_crypto_1.randomBytes)(2).toString('hex').toUpperCase()}`;
        await prisma_1.prisma.user.update({
            where: { id: userId },
            data: { referralCode: newReferralCode }
        });
        user.referralCode = newReferralCode;
    }
    const referredUsers = await prisma_1.prisma.user.findMany({
        where: { referredById: userId },
        select: {
            id: true,
            fullName: true,
            createdAt: true,
            referralRewardClaimed: true,
            pickupRequestsMade: {
                select: {
                    status: true,
                    createdAt: true,
                    items: {
                        select: {
                            exactWeightKg: true,
                        }
                    }
                },
                orderBy: { createdAt: 'asc' },
            }
        },
        orderBy: { createdAt: "desc" },
    });
    const history = referredUsers.map((friend) => {
        // Find the first completed verified pickup (if any)
        const firstVerifiedPickup = friend.pickupRequestsMade.find((p) => p.status === "COMPLETED" && p.items.reduce((sum, i) => sum + (i.exactWeightKg || 0), 0) >= 5);
        // Determine pickup status
        let firstPickupStatus = "Pending";
        if (firstVerifiedPickup) {
            firstPickupStatus = "Completed";
        }
        else if (friend.pickupRequestsMade.length > 0) {
            // They have made pickups, but maybe none are completed and verified >= 5kg
            const activePickups = friend.pickupRequestsMade.filter(p => p.status !== "CANCELLED");
            if (activePickups.some(p => p.status !== "COMPLETED")) {
                firstPickupStatus = "In Progress";
            }
            else {
                firstPickupStatus = "No Qualified Pickup";
            }
        }
        return {
            id: friend.id,
            friendName: friend.fullName,
            registrationDate: friend.createdAt,
            firstPickupStatus,
            rewardStatus: friend.referralRewardClaimed ? "Rewarded" : (firstPickupStatus === "Completed" ? "Pending Approval" : "Waiting"),
            greenPointsEarned: friend.referralRewardClaimed ? "+100" : "0",
        };
    });
    (0, apiResponse_1.sendData)(res, 200, {
        referralCode: user.referralCode,
        friendsInvited: referredUsers.length,
        successfulReferrals: user.successfulReferrals,
        referralPointsEarned: user.referralPointsEarned,
        milestonesClaimed: user.milestonesClaimed,
        history,
    });
}));
