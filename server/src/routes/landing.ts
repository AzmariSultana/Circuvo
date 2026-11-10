import { Router } from "express";
import { prisma } from "../lib/prisma";
import { sendData, sendError } from "../lib/apiResponse";
import { logger } from "../lib/logger";
import { cached } from "../lib/cache";
import { publicRateLimiter } from "../middleware/security";

const landingRouter = Router();

// Public, on every homepage view: computed at most once per 5 minutes (per
// cluster with Redis) instead of 4 aggregate queries per visitor.
landingRouter.get("/stats", publicRateLimiter, async (_req, res) => {
  try {
    const stats = await cached("landing:stats", 300, computeStats);
    res.setHeader("Cache-Control", "public, max-age=300");
    sendData(res, 200, stats);
  } catch (error) {
    logger.error({ err: error }, "Landing stats error");
    sendError(res, 500, "INTERNAL_ERROR", "Failed to fetch landing stats.");
  }
});

// Today's scrap prices per kg (set by admin) — shown while selling so
// households know what's fair. Public and cached: it changes rarely.
landingRouter.get("/market-prices", publicRateLimiter, async (_req, res) => {
  try {
    const prices = await cached("landing:market-prices", 600, () =>
      prisma.scrapMarketPrice.findMany({ select: { category: true, pricePerKgMin: true, pricePerKgMax: true } }),
    );
    res.setHeader("Cache-Control", "public, max-age=600");
    sendData(res, 200, { prices });
  } catch (error) {
    logger.error({ err: error }, "Market prices error");
    sendError(res, 500, "INTERNAL_ERROR", "Failed to fetch market prices.");
  }
});

async function computeStats() {
    // 1. Verified Collectors
    const verifiedCollectorsCount = await prisma.collectorProfile.count({
      where: { verificationStatus: "APPROVED" },
    });

    // 2. Completed Pickups
    const completedPickupsCount = await prisma.pickupRequest.count({
      where: { status: "COMPLETED" },
    });

    const totalCompletedPickups = completedPickupsCount;

    // 3. Total Waste Recycled (Kg)
    // For standard pickups: sum exactWeightKg in PickupRequestItem where parent is COMPLETED
    const standardPickupItems = await prisma.pickupRequestItem.aggregate({
      _sum: { exactWeightKg: true },
      where: {
        pickupRequest: { status: "COMPLETED" },
      },
    });

    const totalWasteRecycled = Math.round(standardPickupItems._sum.exactWeightKg || 0);

    // 4. CO2 Reduced
    // Using an industry standard multiplier: ~1.2 kg CO2 saved per 1 kg of mixed waste recycled
    const co2Reduced = Math.round(totalWasteRecycled * 1.2);

    return {
      totalWasteRecycled,
      completedPickups: totalCompletedPickups,
      verifiedCollectors: verifiedCollectorsCount,
      co2Reduced,
    };
}

export { landingRouter };
