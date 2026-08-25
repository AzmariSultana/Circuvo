"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ratePickupSchema = exports.rejectWeightsSchema = exports.acceptWeightsSchema = exports.submitWeightsSchema = exports.statusUpdateSchema = exports.locationUpdateSchema = exports.joinPickupRoomSchema = exports.createPickupRequestSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const pickupRequestItemSchema = zod_1.z
    .object({
    category: zod_1.z.nativeEnum(client_1.WasteCategory, { required_error: "category is required" }),
    loadSize: zod_1.z.nativeEnum(client_1.LoadSize).optional(),
    quantity: zod_1.z.number().positive().optional(),
    quantityUnit: zod_1.z.string().optional(),
    exactWeightKg: zod_1.z.number().positive().optional(),
})
    .strict();
const itemsSchema = zod_1.z
    .array(pickupRequestItemSchema, { required_error: "items is required" })
    .min(1, "Select at least one item")
    .refine((items) => new Set(items.map((item) => item.category)).size === items.length, {
    message: "Duplicate categories are not allowed — each category can appear at most once per request",
});
const isoDateTimeSchema = zod_1.z.string().datetime({ message: "must be an ISO 8601 datetime string" });
const placeIdSchema = zod_1.z.string().trim().min(1, "placeId is required").max(300);
exports.createPickupRequestSchema = zod_1.z
    .object({
    items: itemsSchema,
    pickupDate: isoDateTimeSchema,
    placeId: placeIdSchema,
    formattedAddress: zod_1.z.string().optional(),
    latitude: zod_1.z.number().optional(),
    longitude: zod_1.z.number().optional(),
    serviceArea: zod_1.z.string().optional(),
    preferredCollectorId: zod_1.z.string().cuid().optional(),
    isExclusiveToPreferred: zod_1.z.boolean().default(false),
    isBulk: zod_1.z.boolean().default(false),
    wasteAnalysisId: zod_1.z.string().cuid().optional(),
    photoUrls: zod_1.z.array(zod_1.z.string()).optional(),
    wasteDescription: zod_1.z.string().optional(),
})
    .strict()
    .superRefine((data, ctx) => {
    const pickup = new Date(data.pickupDate);
    const now = new Date();
    // Allow scheduling from today onwards
    now.setHours(0, 0, 0, 0);
    const pickupDay = new Date(pickup);
    pickupDay.setHours(0, 0, 0, 0);
    if (pickupDay < now) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            message: "pickupDate cannot be in the past",
            path: ["pickupDate"],
        });
    }
});
const pickupIdSchema = zod_1.z.string().trim().min(1, "pickupRequestId is required");
exports.joinPickupRoomSchema = zod_1.z.object({
    pickupRequestId: pickupIdSchema,
});
exports.locationUpdateSchema = zod_1.z.object({
    pickupRequestId: pickupIdSchema,
    lat: zod_1.z.number().min(-90).max(90),
    lng: zod_1.z.number().min(-180).max(180),
});
const STATUS_UPDATE_TARGETS = [
    client_1.PickupStatus.EN_ROUTE,
    client_1.PickupStatus.ARRIVED,
    client_1.PickupStatus.CANCELLED,
];
exports.statusUpdateSchema = zod_1.z.object({
    pickupRequestId: pickupIdSchema,
    status: zod_1.z.enum(STATUS_UPDATE_TARGETS),
});
exports.submitWeightsSchema = zod_1.z.object({
    pickupRequestId: pickupIdSchema,
    weights: zod_1.z.record(zod_1.z.string(), zod_1.z.number().positive()),
});
exports.acceptWeightsSchema = zod_1.z.object({
    pickupRequestId: pickupIdSchema,
});
exports.rejectWeightsSchema = zod_1.z.object({
    pickupRequestId: pickupIdSchema,
});
exports.ratePickupSchema = zod_1.z.object({
    score: zod_1.z.number().int().min(1).max(5),
    comment: zod_1.z.string().trim().max(500).optional(),
});
