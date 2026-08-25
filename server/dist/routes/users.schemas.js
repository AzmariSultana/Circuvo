"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.changePasswordSchema = exports.deleteAccountSchema = exports.updateCollectorProfileSchema = exports.updateProfileSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const phoneRegex = /^\+?[0-9]{7,15}$/;
exports.updateProfileSchema = zod_1.z
    .object({
    fullName: zod_1.z.string().trim().min(1, "Full name is required").max(120).optional(),
    email: zod_1.z.string().trim().email("Enter a valid email").max(255).optional(),
    phone: zod_1.z.string().trim().regex(phoneRegex, "Enter a valid phone number").nullable().optional(),
    placeId: zod_1.z.string().trim().min(1, "placeId cannot be empty").max(300).optional(),
    formattedAddress: zod_1.z.string().optional(),
    latitude: zod_1.z.number().optional(),
    longitude: zod_1.z.number().optional(),
    emailNotificationsEnabled: zod_1.z.boolean().optional(),
    smsNotificationsEnabled: zod_1.z.boolean().optional(),
    rewardsEmailNotificationsEnabled: zod_1.z.boolean().optional(),
})
    .strict();
exports.updateCollectorProfileSchema = zod_1.z
    .object({
    vehicleType: zod_1.z.nativeEnum(client_1.VehicleType),
    vehicleNumber: zod_1.z
        .string()
        .trim()
        .regex(/^[a-zA-Z\s]+[-\s]*[a-zA-Z]+[-\s]*\d{2}[-\s]*\d{4}$/, "Must be a valid BD vehicle number (e.g., Dhaka Metro Ga-11-2233)"),
    licenseNumber: zod_1.z
        .string()
        .trim()
        .regex(/^[a-zA-Z]{2}[a-zA-Z0-9\s/-]{8,18}$/, "Must be a valid BD driving license number (e.g., DK1234567890123)"),
    nidNumber: zod_1.z.string().trim().regex(/^\d{10}$/, "NID number must be exactly 10 digits"),
    presentAddress: zod_1.z.string().trim().min(5, "Present address is too short").max(250, "Present address is too long"),
    permanentAddress: zod_1.z.string().trim().min(5, "Permanent address is too short").max(250, "Permanent address is too long"),
    serviceArea: zod_1.z.string().trim().min(1, "Service area is required").max(120, "Service area is too long"),
    // Radius-based coverage (optional — collectors can set this after their
    // base profile is already saved).
    serviceAreaPlaceId: zod_1.z.string().trim().min(1, "placeId cannot be empty").max(300).optional(),
    serviceAreaFormattedAddress: zod_1.z.string().optional(),
    serviceAreaLatitude: zod_1.z.number().optional(),
    serviceAreaLongitude: zod_1.z.number().optional(),
    serviceAreaRadiusKm: zod_1.z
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
            code: zod_1.z.ZodIssueCode.custom,
            path: ["serviceAreaRadiusKm"],
            message: "Set both a service area location and a radius together.",
        });
    }
    if ((data.serviceAreaLatitude !== undefined || data.serviceAreaLongitude !== undefined) &&
        (data.serviceAreaLatitude === undefined || data.serviceAreaLongitude === undefined)) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ["serviceAreaLongitude"],
            message: "Service area location needs both latitude and longitude.",
        });
    }
});
exports.deleteAccountSchema = zod_1.z
    .object({
    password: zod_1.z.string().min(1, "Password is required").optional(),
})
    .strict();
exports.changePasswordSchema = zod_1.z
    .object({
    currentPassword: zod_1.z.string().min(1, "Current password is required").optional(),
    newPassword: zod_1.z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password must be at most 72 characters"),
})
    .strict();
