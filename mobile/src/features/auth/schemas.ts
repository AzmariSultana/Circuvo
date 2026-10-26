import { z } from "zod";

import type { Dictionary } from "@/i18n/en";

/** Client-side mirrors of server/src/routes/auth.schemas.ts — same rules, messages in the active language. */

function fields(t: Dictionary) {
  return {
    phone: z.string().trim().regex(/^\+?[0-9]{7,15}$/, t.validation.phone),
    password: z.string().min(8, t.validation.passwordMin).max(72, t.validation.passwordMax),
    email: z.string().trim().toLowerCase().email(t.validation.email),
    code: z.string().trim().regex(/^\d{6}$/, t.validation.code),
  };
}

export const loginSchema = (t: Dictionary) =>
  z.object({
    identifier: z.string().trim().min(1, t.validation.identifierRequired),
    password: z.string().min(1, t.validation.passwordRequired),
  });

export const signupSchema = (t: Dictionary) => {
  const { email, phone, password } = fields(t);
  return z
    .object({
      role: z.enum(["USER", "COLLECTOR"]),
      fullName: z.string().trim().min(1, t.validation.nameRequired).max(120),
      email,
      phone: z.union([phone, z.literal("")]),
      password,
    })
    .refine((data) => data.role !== "COLLECTOR" || data.phone !== "", {
      path: ["phone"],
      message: t.validation.collectorPhone,
    });
};

export const verifySchema = (t: Dictionary) => z.object({ code: fields(t).code });
export const forgotSchema = (t: Dictionary) => z.object({ email: fields(t).email });
export const resetSchema = (t: Dictionary) => {
  const { email, code, password } = fields(t);
  return z.object({ email, code, newPassword: password });
};
