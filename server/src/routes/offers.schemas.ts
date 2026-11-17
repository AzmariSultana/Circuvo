import { materialKeySchema } from "../lib/materials";
import { z } from "zod";

const pickupRequestIdSchema = z.string().trim().min(1, "pickupRequestId is required");

const offerMessageSchema = z
  .string()
  .trim()
  .max(500, "message must be 500 characters or fewer")
  .optional()
  .transform((value) => (value && value.length > 0 ? value : undefined));

const MAX_BID_AMOUNT_BDT = 10_000_000;
const MAX_PER_KG_BDT = 5_000;

export const submitOfferSchema = z
  .object({
    pickupRequestId: pickupRequestIdSchema,
    // Ignored: the server derives the headline total from the per-kg rates.
    bidAmount: z
      .number({ error: (issue) => (issue.input === undefined ? "bidAmount is required" : "bidAmount must be a number") })
      .finite("bidAmount must be a finite number")
      .nonnegative("bidAmount must be 0 or greater")
      .max(MAX_BID_AMOUNT_BDT, `bidAmount must be ${MAX_BID_AMOUNT_BDT.toLocaleString("en-US")} or less`)
      .optional(),
    // Per-kg rates per known category; capped so a typo can't create a fortune-sized payment.
    // Keyed by material ("METAL", "METAL_COPPER"); every key must be an item on the pickup (checked in the route).
    bidAmountsPerKg: z.record(
      materialKeySchema,
      z
        .number({ error: "bid amount must be a number" })
        .finite("bid amount must be a finite number")
        .nonnegative("bid amount must be 0 or greater")
        .max(MAX_PER_KG_BDT, `bid per kg must be ৳${MAX_PER_KG_BDT.toLocaleString("en-US")} or less`)
    ),
    message: offerMessageSchema,
  })
  .strict();
export type SubmitOfferInput = z.infer<typeof submitOfferSchema>;
