"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.claimPlatinumGiftSchema = exports.rechargeRequestSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const rewards_1 = require("../lib/rewards");
const phoneNumberSchema = zod_1.z
    .string()
    .trim()
    .regex(/^(?:\+?880|0)1[3-9][0-9]{8}$/, "Enter a valid Bangladeshi mobile number (e.g. 01712345678)");
exports.rechargeRequestSchema = zod_1.z
    .object({
    operator: zod_1.z.nativeEnum(client_1.MobileOperator, { required_error: "operator is required" }),
    simType: zod_1.z.nativeEnum(client_1.SimType, { required_error: "simType is required" }),
    phoneNumber: phoneNumberSchema,
    amountTaka: zod_1.z
        .number({
        required_error: "amountTaka is required",
        invalid_type_error: "amountTaka must be a number",
    })
        .int("amountTaka must be a whole number (no decimals)")
        .min(rewards_1.MIN_RECHARGE_TAKA, `amountTaka must be at least ${rewards_1.MIN_RECHARGE_TAKA} Taka`)
        .max(rewards_1.MAX_RECHARGE_TAKA, `amountTaka must be at most ${rewards_1.MAX_RECHARGE_TAKA} Taka`),
})
    .strict();
exports.claimPlatinumGiftSchema = zod_1.z
    .object({
    gift: zod_1.z.nativeEnum(client_1.PlatinumGift, { required_error: "gift is required" }),
})
    .strict();
