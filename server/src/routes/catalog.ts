import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { CityCorporation, MaterialGrade, Prisma, WasteCategory } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendError } from "../lib/apiResponse";
import { sendValidationError } from "../lib/validationError";
import { publicRateLimiter } from "../middleware/security";
import { getCategorySettings, getPlatformFees, invalidateCatalogCache } from "../lib/catalog";
import { recordActorAudit } from "../lib/adminAudit";
import { cached } from "../lib/cache";

/** Public: which materials are bought right now, how they are graded, today's indicative prices. */
export const catalogRouter = Router();

catalogRouter.get(
  "/",
  publicRateLimiter,
  asyncHandler(async (_req: Request, res: Response) => {
    const [categories, prices] = await Promise.all([
      getCategorySettings(),
      cached("landing:market-prices", 600, () =>
        prisma.scrapMarketPrice.findMany({ select: { category: true, pricePerKgMin: true, pricePerKgMax: true } }),
      ),
    ]);
    res.setHeader("Cache-Control", "public, max-age=300");
    sendData(res, 200, { categories, prices });
  }),
);

/** Admin: category switches, grading rules, platform fees, finance and inbound requests. */
export const adminCatalogRouter = Router();
adminCatalogRouter.use(requireAuth, requireRole("ADMIN"));

const gradeEntry = z.object({
  bn: z.string().trim().min(1).max(80),
  en: z.string().trim().min(1).max(80),
  multiplier: z.number().min(0).max(2),
});
const categoryUpdateSchema = z.object({
  isActive: z.boolean().optional(),
  isRestricted: z.boolean().optional(),
  restrictionNote: z.string().trim().max(300).nullable().optional(),
  gradeGuide: z.partialRecord(z.nativeEnum(MaterialGrade), gradeEntry).optional(),
  sortOrder: z.number().int().min(0).max(100).optional(),
});

adminCatalogRouter.get(
  "/categories",
  asyncHandler(async (_req, res) => sendData(res, 200, { categories: await getCategorySettings() })),
);

adminCatalogRouter.put(
  "/categories/:category",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const category = req.params.category as WasteCategory;
    if (!Object.values(WasteCategory).includes(category)) {
      sendError(res, 400, "VALIDATION_INVALID_VALUE", "Unknown category.", { field: "category" });
      return;
    }
    const parsed = categoryUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { gradeGuide, ...rest } = parsed.data;
    const data = {
      ...rest,
      ...(gradeGuide ? { gradeGuide: gradeGuide as Prisma.InputJsonValue } : {}),
      updatedById: req.user!.id,
    };
    await prisma.scrapCategorySetting.upsert({ where: { category }, update: data, create: { category, ...data } });
    await invalidateCatalogCache();
    void recordActorAudit(req.user!, {
      action: "CATEGORY_SETTINGS_UPDATE",
      entityType: "CATEGORY",
      entityId: category,
      metadata: parsed.data as Prisma.InputJsonValue,
    });
    sendData(res, 200, { categories: await getCategorySettings() });
  }),
);

const feesSchema = z.object({
  householdFeePercent: z.number().min(0).max(30),
  dealerFeePercent: z.number().min(0).max(30),
});

adminCatalogRouter.get("/fees", asyncHandler(async (_req, res) => sendData(res, 200, { fees: await getPlatformFees() })));

adminCatalogRouter.put(
  "/fees",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = feesSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    await prisma.platformSettings.upsert({
      where: { id: "default" },
      update: { ...parsed.data, updatedById: req.user!.id },
      create: { id: "default", ...parsed.data, updatedById: req.user!.id },
    });
    await invalidateCatalogCache();
    void recordActorAudit(req.user!, {
      action: "PLATFORM_FEES_UPDATE",
      entityType: "SETTINGS",
      entityId: "platform-fees",
      metadata: parsed.data,
    });
    sendData(res, 200, { fees: await getPlatformFees() });
  }),
);

/** Money in and Circuvo's recorded commission, per month (last 6 months) and in total. */
adminCatalogRouter.get(
  "/finance",
  asyncHandler(async (_req: Request, res: Response) => {
    const since = new Date();
    since.setUTCMonth(since.getUTCMonth() - 5, 1);
    since.setUTCHours(0, 0, 0, 0);
    const [householdRows, dealerRows] = await Promise.all([
      prisma.$queryRaw<{ month: Date; count: number; amount: number; fees: number }[]>`
        SELECT date_trunc('month', "updatedAt") AS month, COUNT(*)::int AS count,
               COALESCE(SUM(amount), 0)::float AS amount, COALESCE(SUM("platformFeeBdt"), 0)::float AS fees
        FROM "Payment" WHERE status = 'COMPLETED' AND "updatedAt" >= ${since}
        GROUP BY 1 ORDER BY 1`,
      prisma.$queryRaw<{ month: Date; count: number; amount: number; fees: number }[]>`
        SELECT date_trunc('month', "completedAt") AS month, COUNT(*)::int AS count,
               COALESCE(SUM("totalAmountBdt"), 0)::float AS amount, COALESCE(SUM("platformFeeBdt"), 0)::float AS fees
        FROM "DealerTransaction" WHERE status = 'ACCEPTED' AND "completedAt" >= ${since}
        GROUP BY 1 ORDER BY 1`,
    ]);
    const months: { month: string; household: { count: number; amount: number; fees: number }; dealer: { count: number; amount: number; fees: number } }[] = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(since);
      d.setUTCMonth(since.getUTCMonth() + i);
      const key = d.toISOString().slice(0, 7);
      const pick = (rows: typeof householdRows) => {
        const r = rows.find((x) => x.month.toISOString().slice(0, 7) === key);
        return { count: r?.count ?? 0, amount: r?.amount ?? 0, fees: r?.fees ?? 0 };
      };
      months.push({ month: key, household: pick(householdRows), dealer: pick(dealerRows) });
    }
    const sum = (f: (m: (typeof months)[number]) => number) => Math.round(months.reduce((a, m) => a + f(m), 0) * 100) / 100;
    sendData(res, 200, {
      fees: await getPlatformFees(),
      months,
      totals: {
        householdPaid: sum((m) => m.household.amount),
        dealerTraded: sum((m) => m.dealer.amount),
        platformRevenue: sum((m) => m.household.fees + m.dealer.fees),
      },
    });
  }),
);

const inboundListSchema = z.object({
  kind: z.enum(["CONTACT", "GOVERNMENT", "BUSINESS"]).optional(),
  status: z.enum(["NEW", "IN_PROGRESS", "CLOSED"]).optional(),
});

adminCatalogRouter.get(
  "/inbound",
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = inboundListSchema.safeParse(req.query);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const requests = await prisma.inboundRequest.findMany({
      where: { ...(parsed.data.kind ? { kind: parsed.data.kind } : {}), ...(parsed.data.status ? { status: parsed.data.status } : {}) },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    sendData(res, 200, { requests });
  }),
);

adminCatalogRouter.patch(
  "/inbound/:id",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = z.object({ status: z.enum(["NEW", "IN_PROGRESS", "CLOSED"]) }).safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { count } = await prisma.inboundRequest.updateMany({
      where: { id: req.params.id },
      data: { status: parsed.data.status, handledById: req.user!.id },
    });
    if (count === 0) {
      sendError(res, 404, "NOT_FOUND", "Request not found.");
      return;
    }
    void recordActorAudit(req.user!, {
      action: "INBOUND_REQUEST_UPDATE",
      entityType: "INBOUND_REQUEST",
      entityId: req.params.id,
      metadata: parsed.data,
    });
    sendData(res, 200, { ok: true });
  }),
);

/** Public: contact form and partnership requests (government agencies, recycling businesses). */
export const inboundRouter = Router();

const inboundSchema = z
  .object({
    kind: z.enum(["CONTACT", "GOVERNMENT", "BUSINESS"]),
    contactName: z.string().trim().min(2).max(120),
    email: z.string().trim().toLowerCase().email().max(200).optional().or(z.literal("")),
    phone: z.string().trim().max(30).optional().or(z.literal("")),
    organizationName: z.string().trim().max(200).optional().or(z.literal("")),
    organizationType: z.string().trim().max(80).optional().or(z.literal("")),
    cityCorporation: z.nativeEnum(CityCorporation).optional(),
    message: z.string().trim().min(10).max(2000),
    /** Honeypot: real people never fill this hidden field. */
    website: z.string().max(0).optional().or(z.literal("")),
  })
  .refine((d) => Boolean(d.email || d.phone), { path: ["email"], message: "Give an email or a phone number" });

inboundRouter.post(
  "/",
  publicRateLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = inboundSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { website: _honeypot, email, phone, organizationName, organizationType, ...rest } = parsed.data;
    await prisma.inboundRequest.create({
      data: {
        ...rest,
        email: email || null,
        phone: phone || null,
        organizationName: organizationName || null,
        organizationType: organizationType || null,
      },
    });
    sendData(res, 201, { ok: true });
  }),
);
