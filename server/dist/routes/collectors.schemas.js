"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getVerifiedCollectorsSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
exports.getVerifiedCollectorsSchema = zod_1.z
    .object({
    serviceArea: zod_1.z.string().optional(),
    vehicleType: zod_1.z.nativeEnum(client_1.VehicleType).optional(),
    lat: zod_1.z.coerce.number().min(-90).max(90).optional(),
    lng: zod_1.z.coerce.number().min(-180).max(180).optional(),
    minRating: zod_1.z.coerce.number().min(1).max(5).optional(),
    sort: zod_1.z.enum(["nearest", "rating"]).optional(),
})
    .refine((data) => (data.lat === undefined) === (data.lng === undefined), {
    message: "lat and lng must be provided together",
});
