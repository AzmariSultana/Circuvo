import { z } from "zod";
import { VehicleType } from "@prisma/client";

const phoneRegex = /^\+?[0-9]{7,15}$/;

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(1, "Full name is required").max(120).optional(),
    email: z.string().trim().email("Enter a valid email").max(255).optional(),
    phone: z.string().trim().regex(phoneRegex, "Enter a valid phone number").nullable().optional(),
    placeId: z.string().trim().min(1, "placeId cannot be empty").max(300).optional(),
    formattedAddress: z.string().optional(),
    latitude: z.number().optional(),
    longitude: z.number().optional(),
    emailNotificationsEnabled: z.boolean().optional(),
    smsNotificationsEnabled: z.boolean().optional(),
    rewardsEmailNotificationsEnabled: z.boolean().optional(),
  })
  .strict();
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const updateCollectorProfileSchema = z
  .object({
    vehicleType: z.nativeEnum(VehicleType),
    vehicleNumber: z
      .string()
      .trim()
      .regex(
        /^[a-zA-Z\s]+[-\s]*[a-zA-Z]+[-\s]*\d{2}[-\s]*\d{4}$/,
        "Must be a valid BD vehicle number (e.g., Dhaka Metro Ga-11-2233)"
      ),
    licenseNumber: z
      .string()
      .trim()
      .regex(
        /^[a-zA-Z]{2}[a-zA-Z0-9\s/-]{8,18}$/,
        "Must be a valid BD driving license number (e.g., DK1234567890123)"
      ),
    nidNumber: z.string().trim().regex(/^\d{10}$/, "NID number must be exactly 10 digits"),
    presentAddress: z.string().trim().min(5, "Present address is too short").max(250, "Present address is too long"),
    permanentAddress: z.string().trim().min(5, "Permanent address is too short").max(250, "Permanent address is too long"),
    serviceArea: z.string().trim().min(1, "Service area is required").max(120, "Service area is too long"),
    // Radius-based coverage (optional — collectors can set this after their
    // base profile is already saved).
    serviceAreaPlaceId: z.string().trim().min(1, "placeId cannot be empty").max(300).optional(),
    serviceAreaFormattedAddress: z.string().optional(),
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

export const updateRecyclingProfileSchema = z
  .object({
    companyName: z.string().trim().min(1, "Company name is required").optional(),
    tradeLicenseNumber: z.string().trim().optional().nullable(),
    district: z.string().trim().min(1, "District is required").optional(),
    serviceAreas: z.array(z.string()).optional(),
    acceptedWasteMaterials: z.array(z.string()).optional(), // Will map to WasteCategory
  })
  .strict();

export const updateBusinessProfileSchema = z
  .object({
    businessName: z.string().trim().min(1, "Business name is required").optional(),
    tradeLicenseNumber: z.string().trim().optional().nullable(),
  })
  .strict();

export const deleteAccountSchema = z
  .object({
    password: z.string().min(1, "Password is required").optional(),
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

