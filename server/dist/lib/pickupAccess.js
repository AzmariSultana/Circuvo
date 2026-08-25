"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorizePickupAccess = authorizePickupAccess;
const prisma_1 = require("./prisma");
async function authorizePickupAccess(userId, pickupRequestId) {
    const pickup = await prisma_1.prisma.pickupRequest.findUnique({ where: { id: pickupRequestId } });
    if (!pickup) {
        return { ok: false, reason: "not_found" };
    }
    const isRequester = pickup.requesterId === userId;
    const isCollector = pickup.assignedCollectorId === userId;
    if (isRequester && isCollector) {
        return { ok: true, pickup, role: "both" };
    }
    if (isRequester) {
        return { ok: true, pickup, role: "requester" };
    }
    if (isCollector) {
        return { ok: true, pickup, role: "collector" };
    }
    return { ok: false, reason: "forbidden" };
}
