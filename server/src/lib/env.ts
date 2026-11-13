import { z } from "zod";

const originList = z
  .string()
  .min(1, "must be a non-empty origin, or a comma-separated list of origins")
  .transform((value) =>
    value
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: originList,

  DATABASE_URL: z
    .string()
    .min(1, "is required")
    .refine((url) => url.startsWith("postgresql://") || url.startsWith("postgres://"), {
      message: "must be a postgresql:// connection string",
    }),

  JWT_ACCESS_SECRET: z.string().min(16, "must be at least 16 characters"),
  JWT_REFRESH_SECRET: z.string().min(16, "must be at least 16 characters"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("30d"),

  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  GOOGLE_CALLBACK_URL: z.string().optional().default(""),

  // --- Gemini (Waste Analysis, optional — feature disabled if blank) ---
  GEMINI_API_KEY: z.string().transform(s => s.replace(/^["']|["']$/g, '').trim()).optional().default(""),
  GEMINI_MODEL: z.string().optional().default("gemini-3.6-flash"),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),

  SMTP_HOST: z.string().optional().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().optional().default(""),
  SMTP_PASS: z.string().optional().default(""),
  EMAIL_USER: z.string().optional().default(""),
  EMAIL_PASS: z.string().optional().default(""),
  EMAIL_FROM: z.string().optional().default("Circuvo <onboarding@resend.dev>"),

  SENTRY_DSN: z.string().optional().default(""),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),

  ADMIN_EMAIL: z.string().email("must be a valid email for the admin user").default("admin@circuvo.com"),
  ADMIN_PASSWORD: z.string().min(8, "admin password must be at least 8 characters"),

  // --- Redis (scheduler leader-election locking + Socket.IO cross-instance
  // fanout, optional — single-instance/no-locking behavior if blank) ---
  REDIS_URL: z.string().optional().default(""),

  // --- Edge / network ---
  // Number of reverse proxies in front of the API (Render = 1). Never `true`:
  // that trusts any client-supplied X-Forwarded-For and lets attackers pick
  // their own IP to dodge rate limits.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
  COOKIE_DOMAIN: z.string().optional().default(""),
  RATE_LIMIT_GENERAL_PER_15M: z.coerce.number().int().positive().default(1500),
  // Daily per-account caps on paid third-party calls (tune with your plan's pricing).
  AI_CALLS_PER_USER_PER_DAY: z.coerce.number().int().positive().default(20),
  PHOTO_UPLOADS_PER_USER_PER_DAY: z.coerce.number().int().positive().default(40),

  // --- Payments (SSLCommerz) ---
  SSLCOMMERZ_STORE_ID: z.string().optional().default(""),
  SSLCOMMERZ_STORE_PASS: z.string().optional().default(""),
  SSLCOMMERZ_IS_LIVE: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  // Public base URLs used to build gateway callback/redirect links.
  API_URL: z.string().url().default("http://localhost:4000"),
  APP_URL: z.string().url().default(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),

  // Optional self-hosted OSRM (free, open source) for road distances when ordering
  // a collector's stops. Blank = free straight-line × detour estimate.
  OSRM_URL: z.string().optional().default(""),

  // --- Bot protection (Cloudflare Turnstile, free). Blank = disabled. ---
  TURNSTILE_SECRET_KEY: z.string().optional().default(""),

  // --- Web Push (VAPID, free, optional: disabled if keys are blank) ---
  VAPID_PUBLIC_KEY: z.string().trim().optional().default(""),
  VAPID_PRIVATE_KEY: z.string().trim().optional().default(""),
  VAPID_SUBJECT: z
    .string()
    .trim()
    .optional()
    .default("mailto:support@circuvo.com")
    .refine((v) => !v || v.startsWith("mailto:") || v.startsWith("https://"), {
      message: "must start with mailto: or https://",
    }),

  // --- Support hotline shown in help menus ---
  SUPPORT_HOTLINE: z.string().trim().optional().default("01234567891"),
}).superRefine((e, ctx) => {
  if (e.NODE_ENV !== "production") return;
  const need = (ok: boolean, path: string, message: string) => {
    if (!ok) ctx.addIssue({ code: "custom", path: [path], message });
  };
  need(e.JWT_ACCESS_SECRET.length >= 32, "JWT_ACCESS_SECRET", "must be at least 32 characters in production");
  need(e.JWT_REFRESH_SECRET.length >= 32, "JWT_REFRESH_SECRET", "must be at least 32 characters in production");
  need(e.JWT_ACCESS_SECRET !== e.JWT_REFRESH_SECRET, "JWT_REFRESH_SECRET", "must differ from JWT_ACCESS_SECRET");
  need(e.ADMIN_PASSWORD.length >= 12, "ADMIN_PASSWORD", "must be at least 12 characters in production");
  need(Boolean(e.SSLCOMMERZ_STORE_ID && e.SSLCOMMERZ_STORE_PASS), "SSLCOMMERZ_STORE_ID", "SSLCommerz credentials are required in production");
  need(e.API_URL.startsWith("https://"), "API_URL", "must be https in production");
  need(e.APP_URL.startsWith("https://"), "APP_URL", "must be https in production");
  // Without a shared store each instance counts login/PIN failures separately,
  // multiplying the guesses an attacker gets. Free tiers (Upstash, Render Key Value) are enough.
  need(Boolean(e.REDIS_URL), "REDIS_URL", "is required in production so rate limits are shared across instances");
});

export type Env = z.infer<typeof envSchema>;

function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    throw new Error(
      `Invalid environment configuration — refusing to start.\n${issues}\n\n` +
        "Check server/.env against server/server.env.example and fix the values above.",
    );
  }
  return result.data;
}

export const env: Env = parseEnv();
