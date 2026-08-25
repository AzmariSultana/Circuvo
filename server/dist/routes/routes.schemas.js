"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startRouteSchema = void 0;
const zod_1 = require("zod");
exports.startRouteSchema = zod_1.z
    .object({
    pickupRequestIds: zod_1.z.array(zod_1.z.string().trim().min(1)).min(1, "Select at least one pickup"),
})
    .strict();
