import { z } from "zod";

/** Client-side mirrors of server/src/routes/auth.schemas.ts — same rules, same messages. */

const phone = z.string().trim().regex(/^\+?[0-9]{7,15}$/, "Enter a valid phone number");
const password = z.string().min(8, "Password must be at least 8 characters").max(72, "Password must be at most 72 characters");
const email = z.string().trim().toLowerCase().email("Enter a valid email address");
const code = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from your email");

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Email or phone is required"),
  password: z.string().min(1, "Password is required"),
});

export const signupSchema = z
  .object({
    role: z.enum(["USER", "COLLECTOR"]),
    fullName: z.string().trim().min(1, "Full name is required").max(120),
    email,
    phone: z.union([phone, z.literal("")]),
    password,
  })
  .refine((data) => data.role !== "COLLECTOR" || data.phone !== "", {
    path: ["phone"],
    message: "Phone number is required for collector accounts",
  });

export const verifySchema = z.object({ code });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ email, code, newPassword: password });
