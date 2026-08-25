"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.landingRouter = void 0;
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const apiResponse_1 = require("../lib/apiResponse");
const landingRouter = (0, express_1.Router)();
exports.landingRouter = landingRouter;
landingRouter.get("/stats", async (_req, res) => {
    try {
        // 1. Verified Collectors
        const verifiedCollectorsCount = await prisma_1.prisma.collectorProfile.count({
            where: { verificationStatus: "APPROVED" },
        });
        // 2. Completed Pickups
        const completedPickupsCount = await prisma_1.prisma.pickupRequest.count({
            where: { status: "COMPLETED" },
        });
        const totalCompletedPickups = completedPickupsCount;
        // 3. Total Waste Recycled (Kg)
        // For standard pickups: sum exactWeightKg in PickupRequestItem where parent is COMPLETED
        const standardPickupItems = await prisma_1.prisma.pickupRequestItem.aggregate({
            _sum: { exactWeightKg: true },
            where: {
                pickupRequest: { status: "COMPLETED" },
            },
        });
        const totalWasteRecycled = Math.round(standardPickupItems._sum.exactWeightKg || 0);
        // 4. CO2 Reduced
        // Using an industry standard multiplier: ~1.2 kg CO2 saved per 1 kg of mixed waste recycled
        const co2Reduced = Math.round(totalWasteRecycled * 1.2);
        (0, apiResponse_1.sendData)(res, 200, {
            totalWasteRecycled,
            completedPickups: totalCompletedPickups,
            verifiedCollectors: verifiedCollectorsCount,
            co2Reduced,
        });
    }
    catch (error) {
        console.error("Landing stats error:", error);
        (0, apiResponse_1.sendError)(res, 500, "INTERNAL_ERROR", "Failed to fetch landing stats.");
    }
});
