import { z } from "zod";
import { VehicleType, CityCorporation } from "@prisma/client";
import { isValidPin, normalizeBdPhone, normalizeDigits, normalizePin } from "../lib/pinAuth";

const generalPhoneRegex = /^\+?[0-9]{7,15}$/;

function isValidGeneralOrBdPhone(value: string): boolean {
  if (normalizeBdPhone(value)) return true;
  const cleaned = normalizeDigits(value).replace(/[\s()-]/g, "").trim();
  return generalPhoneRegex.test(cleaned);
}

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(1, "Full name is required").max(120).optional(),
    email: z.preprocess(
      (v) => (v === null ? null : typeof v === "string" && v.trim() === "" ? null : v),
      z.string().trim().toLowerCase().email("Enter a valid email").max(255).nullable().optional(),
    ),
    phone: z.preprocess(
      (v) => (v === null ? null : typeof v === "string" && v.trim() === "" ? null : v),
      z
        .string()
        .trim()
        .refine((v) => isValidGeneralOrBdPhone(v), "Enter a valid phone number")
        .nullable()
        .optional(),
    ),
    placeId: z.string().trim().min(1, "placeId cannot be empty").max(300).optional(),
    cityCorporation: z.nativeEnum(CityCorporation).nullable().optional(),
    // The address the user typed (house, road, area, landmark) + the GPS/map pin.
    formattedAddress: z.string().trim().min(5, "Write your house, road and area").max(300).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    emailNotificationsEnabled: z.boolean().optional(),
    rewardsEmailNotificationsEnabled: z.boolean().optional(),
    preferredLocale: z.enum(["bn", "en"]).optional(),
    currentPin: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z
        .string()
        .trim()
        .refine((v) => isValidPin(v), "PIN must be 4 digits")
        .transform((v) => normalizePin(v))
        .optional(),
    ),
    currentPassword: z.preprocess(
      (v) => (typeof v === "string" && v === "" ? undefined : v),
      z.string().min(1, "Current password is required").optional(),
    ),
  })
  .strict();
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updateCollectorProfileSchema = z
  .object({
    cityCorporation: z.nativeEnum(CityCorporation).optional(),
    vehicleType: z.nativeEnum(VehicleType),
    vehicleNumber: z
      .string()
      .trim()
      .regex(
        /^[a-zA-Z\s]+[-\s]*\d{2}[-\s]*\d{4}$/,
        "Must be a valid BD vehicle number (e.g., Dhaka Metro Ga 11 2233)"
      ),
    licenseNumber: z
      .string()
      .trim()
      .regex(
        /^[a-zA-Z]{2}[a-zA-Z0-9\s/-]{8,18}$/,
        "Must be a valid BD driving license number (e.g., DK1234567890123)"
      ),
    nidNumber: z.preprocess(
      (v) => (typeof v === "string" ? normalizeDigits(v).trim() : v),
      z.string().regex(/^(\d{10}|\d{13}|\d{17})$/, "NID number must be 10, 13, or 17 digits"),
    ),
    serviceArea: z.string().trim().min(1, "Service area is required").max(120, "Service area is too long"),
    // Radius-based coverage (optional: collectors can set this after saving base profile).
    serviceAreaPlaceId: z.string().trim().min(1, "placeId cannot be empty").max(300).optional(),
    serviceAreaLatitude: z.number().optional(),
    serviceAreaLongitude: z.number().optional(),
    serviceAreaRadiusKm: z
      .number()
      .min(1, "Radius must be at least 1 km")
      .max(100, "Radius can't exceed 100 km")
      .optional(),
  })

  .strict()
  .superRefine((data, ctx) => {
    const hasCenter = data.serviceAreaLatitude !== undefined || data.serviceAreaLongitude !== undefined;
    const hasRadius = data.serviceAreaRadiusKm !== undefined;
    if (hasCenter !== hasRadius) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["serviceAreaRadiusKm"],
        message: "Set both a service area location and a radius together.",
      });
    }
    if (
      (data.serviceAreaLatitude !== undefined || data.serviceAreaLongitude !== undefined) &&
      (data.serviceAreaLatitude === undefined || data.serviceAreaLongitude === undefined)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["serviceAreaLongitude"],
        message: "Service area location needs both latitude and longitude.",
      });
    }
  });

export type UpdateCollectorProfileInput = z.infer<typeof updateCollectorProfileSchema>;

export const deleteAccountSchema = z
  .object({
    password: z.preprocess(
      (v) => (typeof v === "string" && v === "" ? undefined : v),
      z.string().min(1, "Password is required").optional(),
    ),
    pin: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z
        .string()
        .trim()
        .refine((v) => isValidPin(v), "PIN must be 4 digits")
        .transform((v) => normalizePin(v))
        .optional(),
    ),
  })
  .strict();

export const changePinSchema = z
  .object({
    currentPin: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z
        .string()
        .trim()
        .refine((v) => isValidPin(v), "PIN must be 4 digits")
        .transform((v) => normalizePin(v))
        .optional(),
    ),
    currentPassword: z.preprocess(
      (v) => (typeof v === "string" && v === "" ? undefined : v),
      z.string().min(1, "Current password is required").optional(),
    ),
    newPin: z
      .string()
      .trim()
      .refine((v) => isValidPin(v), "PIN must be 4 digits")
      .transform((v) => normalizePin(v)),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required").optional(),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password must be at most 72 characters"),
  })
  .strict();

