import { materialKeySchema } from "../lib/materials";
import { z } from "zod";
import { MaterialGrade, PickupStatus, PickupStopReason, WasteCategory, CityCorporation } from "@prisma/client";
import { startOfTodayInDhaka } from "../lib/dhakaTime";
import { env } from "../lib/env";
import { normalizeHandoverCode } from "../lib/doorSafety";

const pickupRequestItemSchema = z
  .object({
    category: z.nativeEnum(WasteCategory, { error: (issue) => (issue.input === undefined ? "category is required" : undefined) }),
    /** Sub-material within the family ("METAL_COPPER"); omitted = the family default. */
    materialKey: materialKeySchema.optional(),
    quantity: z.number().positive().max(10_000).optional(),
    quantityUnit: z.enum(["kg", "bags", "boxes", "pieces"]).optional(),
    exactWeightKg: z.number().positive().max(1000).optional(),
  })
  .strict();

const itemsSchema = z
  .array(pickupRequestItemSchema, { error: (issue) => (issue.input === undefined ? "items is required" : undefined) })
  .min(1, "Select at least one item")
  .max(20, "Too many items in one request")
  .refine((items) => new Set(items.map((item) => item.materialKey ?? item.category)).size === items.length, {
    message: "Each material can appear only once per request",
  });

const isoDateTimeSchema = z.string().datetime({ message: "must be an ISO 8601 datetime string" });

const placeIdSchema = z.string().trim().min(1, "placeId is required").max(300);

const MAX_DAYS_AHEAD = 60;

// Dhaka calendar day, not the server's (UTC) day; and not absurdly far ahead
// (stale requests clog every collector's board).
function rejectPastPickupDate(data: { pickupDate: string }, ctx: z.RefinementCtx): void {
  const pickup = new Date(data.pickupDate).getTime();
  const today = startOfTodayInDhaka().getTime();
  if (pickup < today) {
    ctx.addIssue({ code: "custom", message: "pickupDate cannot be in the past", path: ["pickupDate"] });
  } else if (pickup > today + MAX_DAYS_AHEAD * 24 * 60 * 60 * 1000) {
    ctx.addIssue({ code: "custom", message: `pickupDate must be within ${MAX_DAYS_AHEAD} days`, path: ["pickupDate"] });
  }
}

// Only images we uploaded ourselves (Cloudinary, our cloud), never arbitrary
// URLs, which would let anyone plant tracking pixels or hostile links in other
// users' screens.
const ownPhotoUrl = z
  .string()
  .url()
  .max(500)
  .refine((u) => u.startsWith(`https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/`), "Photos must be uploaded through Circuvo");

export const createPickupRequestSchema = z
  .object({
    items: itemsSchema,
    pickupDate: isoDateTimeSchema,
    placeId: placeIdSchema.optional(),
    // Typed address (house/road/area/landmark) + GPS/map pin; both required so collectors can find the house.
    formattedAddress: z.string().trim().min(5, "Write your house, road and area").max(300),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    serviceArea: z.string().trim().max(120).optional(),
    /** The household's choice; when absent the saved one or a guess from the address is used. */
    cityCorporation: z.nativeEnum(CityCorporation).optional(),
    preferredCollectorIds: z
      .array(z.string().cuid())
      .min(1, "Select at least one collector")
      .max(5, "You can request up to 5 specific collectors")
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Duplicate collector selections are not allowed",
      })
      .optional(),
    wasteAnalysisId: z.string().cuid().optional(),
    // Optional: many older users can't take/upload photos; the request must still be possible.
    photoUrls: z.array(ownPhotoUrl).max(4, "A maximum of 4 photos is allowed").optional().default([]),
    wasteDescription: z.string().trim().max(1000).optional(),
  })
  .strict()
  .superRefine(rejectPastPickupDate);
export type CreatePickupRequestInput = z.infer<typeof createPickupRequestSchema>;

export const reschedulePickupSchema = z
  .object({
    pickupDate: isoDateTimeSchema,
  })
  .strict()
  .superRefine(rejectPastPickupDate);
export type ReschedulePickupInput = z.infer<typeof reschedulePickupSchema>;

export const MAX_WEIGHT_PER_CATEGORY_KG = 1000;

const pickupIdSchema = z.string().trim().min(1, "pickupRequestId is required");

export const joinPickupRoomSchema = z.object({
  pickupRequestId: pickupIdSchema,
});
export type JoinPickupRoomInput = z.infer<typeof joinPickupRoomSchema>;

export const locationUpdateSchema = z.object({
  pickupRequestId: pickupIdSchema,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type LocationUpdateInput = z.infer<typeof locationUpdateSchema>;

// Collectors move a job forward only. To abandon one they use POST /pickups/:id/stop,
// which keeps the household informed and lets them cancel or report it.
const STATUS_UPDATE_TARGETS = [
  PickupStatus.EN_ROUTE,
  PickupStatus.ARRIVED,
] as const;

export const statusUpdateSchema = z.object({
  pickupRequestId: pickupIdSchema,
  status: z.enum(
    STATUS_UPDATE_TARGETS as unknown as [PickupStatus, ...PickupStatus[]],
  ),
});
export type StatusUpdateInput = z.infer<typeof statusUpdateSchema>;

export const submitWeightsSchema = z.object({
  pickupRequestId: pickupIdSchema,
  // Household pickups, not industrial loads: 1 t per category is a generous
  // ceiling that still stops a typo (or abuse) inflating payment and points.
  // Keyed by item material key; the handler checks they match the pickup's items exactly.
  weights: z.record(materialKeySchema, z.number().positive().max(MAX_WEIGHT_PER_CATEGORY_KG)),
  scalePhotos: z.record(materialKeySchema, z.string().trim().max(500)).optional(),
  grades: z.record(materialKeySchema, z.nativeEnum(MaterialGrade)).optional(),
});
export type SubmitWeightsInput = z.infer<typeof submitWeightsSchema>;

export const verifyHandoverSchema = z
  .object({
    code: z
      .string()
      .trim()
      .transform((value) => normalizeHandoverCode(value))
      .refine((value) => /^\d{4}$/.test(value), "Enter the 4-digit handover code"),
  })
  .strict();
export type VerifyHandoverInput = z.infer<typeof verifyHandoverSchema>;

export const acceptWeightsSchema = z.object({
  pickupRequestId: pickupIdSchema,
});
export type AcceptWeightsInput = z.infer<typeof acceptWeightsSchema>;

export const rejectWeightsSchema = z.object({
  pickupRequestId: pickupIdSchema,
  /** What the household says is wrong, passed to the collector, and to admin if it repeats. */
  reason: z.string().trim().max(300).optional(),
});
export type RejectWeightsInput = z.infer<typeof rejectWeightsSchema>;

export const stopPickupSchema = z
  .object({
    reason: z.nativeEnum(PickupStopReason, { error: (issue) => (issue.input === undefined ? "reason is required" : undefined) }),
    customReason: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.reason === PickupStopReason.OTHER && !data.customReason?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "customReason is required when reason is OTHER",
        path: ["customReason"],
      });
    }
  });
export type StopPickupInput = z.infer<typeof stopPickupSchema>;

export const ratePickupSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});
export type RatePickupInput = z.infer<typeof ratePickupSchema>;

export const confirmWeightsSchema = z
  .object({
    cashReceived: z.boolean().optional().default(false),
  })
  .strict();
export type ConfirmWeightsInput = z.infer<typeof confirmWeightsSchema>;
