"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.submitOfferSchema = void 0;
const zod_1 = require("zod");
const pickupRequestIdSchema = zod_1.z.string().trim().min(1, "pickupRequestId is required");
const offerMessageSchema = zod_1.z
    .string()
    .trim()
    .max(500, "message must be 500 characters or fewer")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));
const MAX_BID_AMOUNT_BDT = 10000000;
exports.submitOfferSchema = zod_1.z
    .object({
    pickupRequestId: pickupRequestIdSchema,
    bidAmount: zod_1.z
        .number({ required_error: "bidAmount is required", invalid_type_error: "bidAmount must be a number" })
        .finite("bidAmount must be a finite number")
        .nonnegative("bidAmount must be 0 or greater")
        .max(MAX_BID_AMOUNT_BDT, `bidAmount must be ${MAX_BID_AMOUNT_BDT.toLocaleString("en-US")} or less`),
    bidAmountsPerKg: zod_1.z.record(zod_1.z.string(), zod_1.z
        .number({ invalid_type_error: "bid amount must be a number" })
        .finite("bid amount must be a finite number")
        .nonnegative("bid amount must be 0 or greater")),
    message: offerMessageSchema,
})
    .strict();
