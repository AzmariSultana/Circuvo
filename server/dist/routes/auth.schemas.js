"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetPasswordSchema = exports.forgotPasswordSchema = exports.verifyEmailSchema = exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
const phoneRegex = /^\+?[0-9]{7,15}$/;
const selectableRole = zod_1.z.enum([client_1.Role.USER, client_1.Role.COLLECTOR]);
const selectableAccountType = zod_1.z.enum([client_1.AccountType.HOUSEHOLD]);
exports.registerSchema = zod_1.z
    .object({
    email: zod_1.z.string().trim().toLowerCase().email("Enter a valid email address"),
    phone: zod_1.z.string().trim().regex(phoneRegex, "Enter a valid phone number").optional(),
    password: zod_1.z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password must be at most 72 characters"),
    fullName: zod_1.z.string().trim().min(1, "Full name is required").max(120),
    role: selectableRole.optional().default(client_1.Role.USER),
    accountType: selectableAccountType.optional(),
    referralCode: zod_1.z.string().trim().optional(),
})
    .superRefine((data, ctx) => {
    if (data.role === client_1.Role.USER) {
        if (data.accountType === undefined) {
            ctx.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                path: ["accountType"],
                message: "accountType is required (HOUSEHOLD) when role is USER",
            });
        }
    }
    else if (data.accountType !== undefined) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ["accountType"],
            message: "accountType is only valid when role is USER",
        });
    }
    if (data.role === client_1.Role.COLLECTOR && data.phone === undefined) {
        ctx.addIssue({
            code: zod_1.z.ZodIssueCode.custom,
            path: ["phone"],
            message: "Phone number is required for collector accounts",
        });
    }
});
exports.loginSchema = zod_1.z.object({
    identifier: zod_1.z.string().trim().toLowerCase().min(1, "Email or phone is required"),
    password: zod_1.z.string().min(1, "Password is required"),
});
exports.verifyEmailSchema = zod_1.z.object({
    code: zod_1.z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your email"),
});
exports.forgotPasswordSchema = zod_1.z.object({
    email: zod_1.z.string().trim().toLowerCase().email("Enter a valid email address"),
});
exports.resetPasswordSchema = zod_1.z.object({
    email: zod_1.z.string().trim().toLowerCase().email("Enter a valid email address"),
    code: zod_1.z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your email"),
    newPassword: zod_1.z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password must be at most 72 characters"),
});
