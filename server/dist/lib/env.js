"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const zod_1 = require("zod");
const originList = zod_1.z
    .string()
    .min(1, "must be a non-empty origin, or a comma-separated list of origins")
    .transform((value) => value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean));
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(["development", "test", "production"]).default("development"),
    PORT: zod_1.z.coerce.number().int().positive().default(4000),
    CLIENT_ORIGIN: originList,
    DATABASE_URL: zod_1.z
        .string()
        .min(1, "is required")
        .refine((url) => url.startsWith("postgresql://") || url.startsWith("postgres://"), {
        message: "must be a postgresql:// connection string",
    }),
    JWT_ACCESS_SECRET: zod_1.z.string().min(16, "must be at least 16 characters"),
    JWT_REFRESH_SECRET: zod_1.z.string().min(16, "must be at least 16 characters"),
    JWT_ACCESS_EXPIRES_IN: zod_1.z.string().default("15m"),
    JWT_REFRESH_EXPIRES_IN: zod_1.z.string().default("7d"),
    GOOGLE_CLIENT_ID: zod_1.z.string().optional().default(""),
    GOOGLE_CLIENT_SECRET: zod_1.z.string().optional().default(""),
    GOOGLE_CALLBACK_URL: zod_1.z.string().optional().default(""),
    GOOGLE_MAPS_SERVER_API_KEY: zod_1.z.string().optional().default(""),
    // --- AI Vision (Waste Recognition, optional — feature disabled if blank) ---
    GOOGLE_VISION_API_KEY: zod_1.z.string().transform(s => s.replace(/^["']|["']$/g, '').trim()).optional().default(""),
    // --- Gemini (Waste Analysis, optional — feature disabled if blank) ---
    GEMINI_API_KEY: zod_1.z.string().transform(s => s.replace(/^["']|["']$/g, '').trim()).optional().default(""),
    GEMINI_MODEL: zod_1.z.string().optional().default("gemini-3.6-flash"),
    CLOUDINARY_CLOUD_NAME: zod_1.z.string().optional().default(""),
    CLOUDINARY_API_KEY: zod_1.z.string().optional().default(""),
    CLOUDINARY_API_SECRET: zod_1.z.string().optional().default(""),
    SMTP_HOST: zod_1.z.string().optional().default(""),
    SMTP_PORT: zod_1.z.coerce.number().int().positive().default(465),
    SMTP_USER: zod_1.z.string().optional().default(""),
    SMTP_PASS: zod_1.z.string().optional().default(""),
    EMAIL_USER: zod_1.z.string().optional().default(""),
    EMAIL_PASS: zod_1.z.string().optional().default(""),
    EMAIL_FROM: zod_1.z.string().optional().default("Circuvo <onboarding@resend.dev>"),
    SENTRY_DSN: zod_1.z.string().optional().default(""),
    LOG_LEVEL: zod_1.z
        .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
        .default("info"),
    ADMIN_EMAIL: zod_1.z.string().email("must be a valid email for the admin user").default("admin@circuvo.com"),
    ADMIN_PASSWORD: zod_1.z.string().min(8, "admin password must be at least 8 characters"),
});
function parseEnv(source = process.env) {
    const result = envSchema.safeParse(source);
    if (!result.success) {
        const issues = result.error.issues
            .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
            .join("\n");
        throw new Error(`Invalid environment configuration — refusing to start.\n${issues}\n\n` +
            "Check server/.env against server/server.env.example and fix the values above.");
    }
    return result.data;
}
exports.env = parseEnv();
