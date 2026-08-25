"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OPERATOR_PHONE_PREFIXES = exports.BONUS_POINTS = exports.POINTS_PER_KG = exports.POINTS_PER_TAKA = exports.MAX_RECHARGE_TAKA = exports.MIN_RECHARGE_TAKA = void 0;
exports.calculatePointsForRecharge = calculatePointsForRecharge;
exports.isPhoneNumberValidForOperator = isPhoneNumberValidForOperator;
exports.calculateBaseGreenPoints = calculateBaseGreenPoints;
exports.calculateBonusPoints = calculateBonusPoints;
exports.calculateMembershipLevel = calculateMembershipLevel;
exports.getMembershipBonusPercentage = getMembershipBonusPercentage;
exports.getMembershipBadge = getMembershipBadge;
exports.getMonthlyPickupCount = getMonthlyPickupCount;
exports.calculateGreenPointsForPickup = calculateGreenPointsForPickup;
const prisma_1 = require("./prisma");
exports.MIN_RECHARGE_TAKA = 20;
exports.MAX_RECHARGE_TAKA = 100000;
exports.POINTS_PER_TAKA = 10;
exports.POINTS_PER_KG = {
    PAPER: 6,
    ORGANIC: 4,
    PLASTIC: 8,
    GLASS: 4,
    METAL: 10,
    ELECTRONIC: 20,
    OTHER: 2,
};
exports.BONUS_POINTS = {
    FIRST_PICKUP_MONTH: 10,
    HEAVY_RECYCLING: 20,
    E_WASTE: 15,
    MONTHLY_MILESTONE: 30,
};
function calculatePointsForRecharge(amountTaka) {
    return amountTaka * exports.POINTS_PER_TAKA;
}
exports.OPERATOR_PHONE_PREFIXES = {
    GRAMEENPHONE: ["017", "013"],
    BANGLALINK: ["019", "014"],
    ROBI: ["018"],
    AIRTEL: ["016"],
    TELETALK: ["015"],
};
function isPhoneNumberValidForOperator(phoneNumber, operator) {
    const prefixes = exports.OPERATOR_PHONE_PREFIXES[operator];
    const digitsOnly = phoneNumber.replace(/\D/g, "");
    const localNumber = digitsOnly.slice(-11);
    const prefix = localNumber.slice(0, 3);
    return prefixes.includes(prefix);
}
function calculateBaseGreenPoints(items) {
    let totalBasePoints = 0;
    const materialsBreakdown = [];
    for (const item of items) {
        const pointsPerKg = exports.POINTS_PER_KG[item.category] ?? exports.POINTS_PER_KG.OTHER;
        const points = Math.round(item.exactWeightKg * pointsPerKg);
        totalBasePoints += points;
        materialsBreakdown.push({
            category: item.category,
            weight: item.exactWeightKg,
            points,
        });
    }
    return { totalBasePoints, materialsBreakdown };
}
function calculateBonusPoints(items, isFirstPickupThisMonth, isFifthPickupThisMonth) {
    let totalBonusPoints = 0;
    const bonusesBreakdown = [];
    const totalWeight = items.reduce((sum, item) => sum + item.exactWeightKg, 0);
    if (isFirstPickupThisMonth) {
        totalBonusPoints += exports.BONUS_POINTS.FIRST_PICKUP_MONTH;
        bonusesBreakdown.push({ name: "First Pickup of Month", points: exports.BONUS_POINTS.FIRST_PICKUP_MONTH });
    }
    if (totalWeight >= 20) {
        totalBonusPoints += exports.BONUS_POINTS.HEAVY_RECYCLING;
        bonusesBreakdown.push({ name: "Heavy Recycling", points: exports.BONUS_POINTS.HEAVY_RECYCLING });
    }
    const hasEwaste = items.some((item) => item.category === "ELECTRONIC");
    if (hasEwaste) {
        totalBonusPoints += exports.BONUS_POINTS.E_WASTE;
        bonusesBreakdown.push({ name: "E-waste Bonus", points: exports.BONUS_POINTS.E_WASTE });
    }
    if (isFifthPickupThisMonth) {
        totalBonusPoints += exports.BONUS_POINTS.MONTHLY_MILESTONE;
        bonusesBreakdown.push({ name: "Monthly Recycling Milestone", points: exports.BONUS_POINTS.MONTHLY_MILESTONE });
    }
    return { totalBonusPoints, bonusesBreakdown };
}
function calculateMembershipLevel(totalPoints) {
    if (totalPoints >= 3000)
        return "PLATINUM";
    if (totalPoints >= 1501)
        return "GOLD";
    if (totalPoints >= 501)
        return "SILVER";
    return "BRONZE";
}
function getMembershipBonusPercentage(level) {
    switch (level) {
        case "PLATINUM":
            return 15;
        case "GOLD":
            return 10;
        case "SILVER":
            return 5;
        case "BRONZE":
        default:
            return 0;
    }
}
function getMembershipBadge(level) {
    switch (level) {
        case "PLATINUM":
            return "Platinum Badge";
        case "GOLD":
            return "Gold Badge";
        case "SILVER":
            return "Silver Badge";
        case "BRONZE":
        default:
            return "Bronze Badge";
    }
}
async function getMonthlyPickupCount(userId, tx) {
    const db = tx ?? prisma_1.prisma;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    return db.pickupRequest.count({
        where: {
            requesterId: userId,
            status: "COMPLETED",
            updatedAt: {
                gte: startOfMonth,
                lte: endOfMonth,
            },
        },
    });
}
async function calculateGreenPointsForPickup(userId, items, tx) {
    const { totalBasePoints, materialsBreakdown } = calculateBaseGreenPoints(items);
    const completedPickupsThisMonth = await getMonthlyPickupCount(userId, tx);
    const isFirstPickupThisMonth = completedPickupsThisMonth === 0;
    // If completedPickupsThisMonth is 4, then this current pickup will be the 5th
    const isFifthPickupThisMonth = completedPickupsThisMonth === 4;
    const { totalBonusPoints, bonusesBreakdown } = calculateBonusPoints(items, isFirstPickupThisMonth, isFifthPickupThisMonth);
    // Apply Membership Bonus
    const db = tx ?? prisma_1.prisma;
    const user = await db.user.findUnique({ where: { id: userId }, select: { greenPointsBalance: true, totalGreenPoints: true } });
    const lifetimePoints = Math.max(user?.totalGreenPoints ?? 0, user?.greenPointsBalance ?? 0);
    const currentLevel = calculateMembershipLevel(lifetimePoints);
    const membershipBonusPercentage = getMembershipBonusPercentage(currentLevel);
    const subtotal = totalBasePoints + totalBonusPoints;
    const membershipBonusPoints = Math.round(subtotal * (membershipBonusPercentage / 100));
    if (membershipBonusPoints > 0) {
        bonusesBreakdown.push({
            name: `${currentLevel.charAt(0).toUpperCase() + currentLevel.slice(1).toLowerCase()} Member Bonus (${membershipBonusPercentage}%)`,
            points: membershipBonusPoints,
        });
    }
    const finalTotalBonusPoints = totalBonusPoints + membershipBonusPoints;
    const totalPoints = totalBasePoints + finalTotalBonusPoints;
    const rewardReason = {
        materials: materialsBreakdown,
        bonuses: bonusesBreakdown,
        basePoints: totalBasePoints,
        bonusPoints: finalTotalBonusPoints,
        totalPoints: totalPoints,
    };
    return { totalPoints, basePoints: totalBasePoints, bonusPoints: finalTotalBonusPoints, rewardReason };
}
