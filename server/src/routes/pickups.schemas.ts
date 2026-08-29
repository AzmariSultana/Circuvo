import { z } from "zod";
import { PickupStatus, PickupStopReason, WasteCategory } from "@prisma/client";

const pickupRequestItemSchema = z
  .object({
    category: z.nativeEnum(WasteCategory, { required_error: "category is required" }),
    quantity: z.number().positive().optional(),
    quantityUnit: z.string().optional(),
    exactWeightKg: z.number().positive().optional(),
  })
  .strict();

const itemsSchema = z
  .array(pickupRequestItemSchema, { required_error: "items is required" })
  .min(1, "Select at least one item")
  .refine((items) => new Set(items.map((item) => item.category)).size === items.length, {
    message: "Duplicate categories are not allowed — each category can appear at most once per request",
  });

const isoDateTimeSchema = z.string().datetime({ message: "must be an ISO 8601 datetime string" });

const placeIdSchema = z.string().trim().min(1, "placeId is required").max(300);

function rejectPastPickupDate(data: { pickupDate: string }, ctx: z.RefinementCtx): void {
  const pickup = new Date(data.pickupDate);
  const now = new Date();

  // Allow scheduling from today onwards
  now.setHours(0, 0, 0, 0);
  const pickupDay = new Date(pickup);
  pickupDay.setHours(0, 0, 0, 0);

  if (pickupDay < now) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "pickupDate cannot be in the past",
      path: ["pickupDate"],
    });
  }
}

export const createPickupRequestSchema = z
  .object({
    items: itemsSchema,
    pickupDate: isoDateTimeSchema,
    placeId: placeIdSchema,
    formattedAddress: z.string().optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    serviceArea: z.string().optional(),
    preferredCollectorIds: z
      .array(z.string().cuid())
      .min(1, "Select at least one collector")
      .max(5, "You can request up to 5 specific collectors")
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Duplicate collector selections are not allowed",
      })
      .optional(),
    wasteAnalysisIds: z
      .array(z.string().cuid())
      .min(1)
      .max(8)
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Duplicate scan ids are not allowed",
      })
      .optional(),
    photoUrls: z
      .array(z.string())
      .min(1, "At least one photo is required")
      .max(4, "A maximum of 4 photos is allowed"),
    wasteDescription: z.string().optional(),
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

const STATUS_UPDATE_TARGETS = [
  PickupStatus.EN_ROUTE,
  PickupStatus.ARRIVED,
  PickupStatus.CANCELLED,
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
  weights: z.record(z.string(), z.number().positive()),
});
export type SubmitWeightsInput = z.infer<typeof submitWeightsSchema>;

export const acceptWeightsSchema = z.object({
  pickupRequestId: pickupIdSchema,
});
export type AcceptWeightsInput = z.infer<typeof acceptWeightsSchema>;

export const rejectWeightsSchema = z.object({
  pickupRequestId: pickupIdSchema,
});
export type RejectWeightsInput = z.infer<typeof rejectWeightsSchema>;

export const stopPickupSchema = z
  .object({
    reason: z.nativeEnum(PickupStopReason, { required_error: "reason is required" }),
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
