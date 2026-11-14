import { z } from "zod";
import { Role, AccountType } from "@prisma/client";
import { isValidPin, normalizeBdPhone, normalizeDigits, normalizePin } from "../lib/pinAuth";

const generalPhoneRegex = /^\+?[0-9]{7,15}$/;

function isValidGeneralOrBdPhone(value: string): boolean {
  if (normalizeBdPhone(value)) return true;
  const cleaned = normalizeDigits(value).replace(/[\s()-]/g, "").trim();
  return generalPhoneRegex.test(cleaned);
}

const selectableRole = z.enum([Role.USER, Role.COLLECTOR, Role.DEALER]);
const selectableAccountType = z.enum([AccountType.HOUSEHOLD]);

export const registerSchema = z
  .object({
    email: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.string().trim().toLowerCase().email("Enter a valid email address").optional(),
    ),
    phone: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.string().trim().optional(),
    ),
    pin: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.string().trim().optional(),
    ),
    password: z.preprocess(
      (v) => (typeof v === "string" && v === "" ? undefined : v),
      z
        .string()
        .min(8, "Password must be at least 8 characters")
        .max(72, "Password must be at most 72 characters")
        .optional(),
    ),
    fullName: z.string().trim().min(1, "Full name is required").max(120),
    role: selectableRole.optional().default(Role.USER),
    accountType: selectableAccountType.optional(),
    businessName: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.string().trim().max(120).optional(),
    ),
    businessType: z.enum(["SCRAP_DEALER", "RECYCLER", "AGGREGATOR"]).optional(),
    referralCode: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
      z.string().trim().optional(),
    ),
    preferredLocale: z.enum(["bn", "en"]).optional().default("bn"),
    /** Explicit consent to the Terms and Privacy Policy (recorded with TERMS_VERSION). */
    acceptTerms: z.literal(true, { message: "Please accept the Terms and Privacy Policy" }),
  })
  .superRefine((data, ctx) => {
    if (data.role === Role.USER) {
      if (data.accountType === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["accountType"],
          message: "accountType is required (HOUSEHOLD) when role is USER",
        });
      }

      const hasPin = data.pin !== undefined;
      const hasPassword = data.password !== undefined;

      if (hasPin) {
        if (!isValidPin(data.pin!)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["pin"],
            message: "PIN must be exactly 4 digits",
          });
        }
        if (!data.phone || !normalizeBdPhone(data.phone)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["phone"],
            message: "Enter a valid Bangladesh phone number (01XXXXXXXXX)",
          });
        }
      } else if (hasPassword) {
        if (!data.email) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["email"],
            message: "Enter a valid email address",
          });
        }
        if (data.phone && !isValidGeneralOrBdPhone(data.phone)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["phone"],
            message: "Enter a valid phone number",
          });
        }
      } else {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["pin"],
          message: "Enter a 4-digit PIN (or password with email)",
        });
      }
    } else {
      if (data.accountType !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["accountType"],
          message: "accountType is only valid when role is USER",
        });
      }
      if (data.pin !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["pin"],
          message: "PIN authentication is only available for household accounts",
        });
      }
      if (!data.email) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["email"],
          message: "Email address is required for collector accounts",
        });
      }
      if (!data.password) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["password"],
          message: "Password must be at least 8 characters",
        });
      }
      if (!data.phone || !isValidGeneralOrBdPhone(data.phone)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["phone"],
          message: "Valid phone number is required for collector accounts",
        });
      }
    }
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z
  .object({
    identifier: z.string().trim().toLowerCase().min(1, "Email or phone is required"),
    pin: z.string().trim().optional(),
    password: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const hasPin = typeof data.pin === "string" && data.pin.length > 0;
    const hasPassword = typeof data.password === "string" && data.password.length > 0;
    if (!hasPin && !hasPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pin"],
        message: "Enter your 4-digit PIN or password",
      });
      return;
    }
    if (hasPin && hasPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pin"],
        message: "Submit either a PIN or a password, not both",
      });
      return;
    }
    if (hasPin && !isValidPin(data.pin!)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["pin"],
        message: "PIN must be exactly 4 digits",
      });
    }
  });
export type LoginInput = z.infer<typeof loginSchema>;

export const verifyEmailSchema = z.object({
  code: z
    .string()
    .trim()
    .refine((v) => /^\d{6}$/.test(normalizeDigits(v)), "Enter the 6-digit code from your email")
    .transform((v) => normalizeDigits(v)),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid email address"),
    code: z
      .string()
      .trim()
      .refine((v) => /^\d{6}$/.test(normalizeDigits(v)), "Enter the 6-digit code from your email")
      .transform((v) => normalizeDigits(v)),
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(72, "Password must be at most 72 characters")
      .optional(),
    newPin: z
      .string()
      .trim()
      .refine((v) => isValidPin(v), "PIN must be exactly 4 digits")
      .transform((v) => normalizePin(v))
      .optional(),
  })
  .superRefine((data, ctx) => {
    const hasPassword = Boolean(data.newPassword);
    const hasPin = Boolean(data.newPin);
    if (hasPassword === hasPin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasPassword ? "newPassword" : "newPin"],
        message: "Provide either a new 4-digit PIN or a new password",
      });
    }
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** Bump when the Terms or Privacy Policy change materially. */
export const TERMS_VERSION = "2026-11";
