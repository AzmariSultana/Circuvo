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
import { getMaterials, invalidateMaterials } from "../lib/materials";
import { recordActorAudit } from "../lib/adminAudit";
import { cached } from "../lib/cache";
import { normalizeBdPhone } from "../lib/pinAuth";

/** Public: which materials are bought right now, how they are graded, today's indicative prices. */
export const catalogRouter = Router();

catalogRouter.get(
  "/",
  publicRateLimiter,
  asyncHandler(async (_req: Request, res: Response) => {
    const [categories, materials, prices] = await Promise.all([
      getCategorySettings(),
      getMaterials(),
      cached("landing:market-prices", 600, () =>
        prisma.scrapMarketPrice.findMany({ select: { category: true, pricePerKgMin: true, pricePerKgMax: true } }),
      ),
    ]);
    res.setHeader("Cache-Control", "public, max-age=300");
    // All materials (inactive ones still label old pickups); clients offer only active ones.
    sendData(res, 200, {
      categories,
      prices,
      materials: materials.map(({ updatedById: _u, createdAt: _c, ...m }) => m),
    });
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

// --- Materials (sub-types under each family) -----------------------------------------

const priceFields = {
  pricePerKgMin: z.number().min(0).max(5000).nullable().optional(),
  pricePerKgMax: z.number().min(0).max(5000).nullable().optional(),
};
const materialBase = z.object({
  nameBn: z.string().trim().min(1).max(60),
  nameEn: z.string().trim().min(1).max(60),
  examplesBn: z.string().trim().max(120).nullable().optional(),
  examplesEn: z.string().trim().max(120).nullable().optional(),
  ...priceFields,
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});
const pricesMakeSense = (m: { pricePerKgMin?: number | null; pricePerKgMax?: number | null; isActive?: boolean }) =>
  (m.pricePerKgMin == null || m.pricePerKgMax == null || m.pricePerKgMin <= m.pricePerKgMax);
const createMaterialSchema = materialBase
  .extend({ family: z.nativeEnum(WasteCategory) })
  .refine(pricesMakeSense, { path: ["pricePerKgMax"], message: "Max price must be at least the min price" });
const updateMaterialSchema = materialBase.partial().refine(pricesMakeSense, { path: ["pricePerKgMax"], message: "Max price must be at least the min price" });

/** Family default materials share the family price table used by the landing page and AI estimates. */
async function syncFamilyPrice(key: string, adminId: string) {
  const m = await prisma.scrapMaterial.findUnique({ where: { key } });
  if (!m || m.key !== m.family || m.pricePerKgMin == null || m.pricePerKgMax == null) return;
  await prisma.scrapMarketPrice.upsert({
    where: { category: m.family },
    update: { pricePerKgMin: m.pricePerKgMin, pricePerKgMax: m.pricePerKgMax, effectiveFrom: new Date(), updatedById: adminId },
    create: { category: m.family, pricePerKgMin: m.pricePerKgMin, pricePerKgMax: m.pricePerKgMax, updatedById: adminId },
  });
}

/**
 * What collectors actually offered per kg for each kind over the last 30 days: the check on the
 * published prices (admins set them; real bids show when one is too high or too low).
 */
export interface CollectorRateStats {
  offers: number;
  p25: number;
  median: number;
  p75: number;
}
function getCollectorRates(): Promise<Record<string, CollectorRateStats>> {
  return cached("catalog:collector-rates:v1", 3600, async () => {
    const rows = await prisma.$queryRaw<{ key: string; offers: bigint; p25: number; median: number; p75: number }[]>`
      SELECT r.key,
             COUNT(*) AS offers,
             percentile_cont(0.25) WITHIN GROUP (ORDER BY r.value::float8) AS p25,
             percentile_cont(0.5)  WITHIN GROUP (ORDER BY r.value::float8) AS median,
             percentile_cont(0.75) WITHIN GROUP (ORDER BY r.value::float8) AS p75
      FROM "Offer" o, jsonb_each_text(o."bidAmountsPerKg"::jsonb) AS r(key, value)
      WHERE o."createdAt" > NOW() - INTERVAL '30 days'
        AND jsonb_typeof(o."bidAmountsPerKg"::jsonb) = 'object'
        AND r.value ~ '^[0-9]+(\.[0-9]+)?$'
      GROUP BY r.key`;
    return Object.fromEntries(
      rows.map((r) => [r.key, { offers: Number(r.offers), p25: Math.round(r.p25), median: Math.round(r.median), p75: Math.round(r.p75) }]),
    );
  });
}

adminCatalogRouter.get(
  "/materials",
  asyncHandler(async (_req, res) => {
    const [materials, collectorRates] = await Promise.all([getMaterials(), getCollectorRates()]);
    sendData(res, 200, { materials, collectorRates });
  }),
);

adminCatalogRouter.post(
  "/materials",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = createMaterialSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const { family, ...data } = parsed.data;
    // Key from the English name: "Copper wire" under METAL -> METAL_COPPER_WIRE.
    const suffix = data.nameEn.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 30);
    if (!suffix) {
      sendError(res, 400, "VALIDATION_INVALID_VALUE", "English name needs letters or numbers.", { field: "nameEn" });
      return;
    }
    const key = `${family}_${suffix}`;
    if (data.isActive && (data.pricePerKgMin == null || data.pricePerKgMax == null)) {
      sendError(res, 400, "PRICE_REQUIRED", "Set today's price range before switching a material on.", { field: "pricePerKgMin" });
      return;
    }
    try {
      const material = await prisma.scrapMaterial.create({ data: { key, family, ...data, isActive: data.isActive ?? false, updatedById: req.user!.id } });
      await invalidateMaterials();
      void recordActorAudit(req.user!, { action: "CATEGORY_SETTINGS_UPDATE", entityType: "CATEGORY", entityId: key, metadata: { created: true } });
      sendData(res, 201, { material });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        sendError(res, 409, "MATERIAL_EXISTS", "A material with this English name already exists in this family.", { key });
        return;
      }
      throw err;
    }
  }),
);

adminCatalogRouter.patch(
  "/materials/:key",
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateMaterialSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const existing = await prisma.scrapMaterial.findUnique({ where: { key: req.params.key } });
    if (!existing) {
      sendError(res, 404, "NOT_FOUND", "Material not found.");
      return;
    }
    // Family names are the app-wide labels (web and mobile dictionaries); only sub-materials are renamed here.
    if (existing.key === existing.family && (parsed.data.nameBn !== undefined || parsed.data.nameEn !== undefined)) {
      if ((parsed.data.nameBn ?? existing.nameBn) !== existing.nameBn || (parsed.data.nameEn ?? existing.nameEn) !== existing.nameEn) {
        sendError(res, 400, "FAMILY_NAME_FIXED", "Family names are fixed so every screen matches. Add a sub-material instead.", { field: "nameEn" });
        return;
      }
    }
    const next = { ...existing, ...parsed.data };
    if (next.isActive && (next.pricePerKgMin == null || next.pricePerKgMax == null)) {
      sendError(res, 400, "PRICE_REQUIRED", "Set today's price range before switching a material on.", { field: "pricePerKgMin" });
      return;
    }
    if (next.pricePerKgMin != null && next.pricePerKgMax != null && next.pricePerKgMin > next.pricePerKgMax) {
      sendError(res, 400, "VALIDATION_INVALID_VALUE", "Max price must be at least the min price.", { field: "pricePerKgMax" });
      return;
    }
    const material = await prisma.scrapMaterial.update({ where: { key: existing.key }, data: { ...parsed.data, updatedById: req.user!.id } });
    await syncFamilyPrice(existing.key, req.user!.id);
    await invalidateMaterials();
    void recordActorAudit(req.user!, {
      action: parsed.data.pricePerKgMin !== undefined || parsed.data.pricePerKgMax !== undefined ? "PRICE_UPDATE" : "CATEGORY_SETTINGS_UPDATE",
      entityType: "CATEGORY",
      entityId: existing.key,
      metadata: parsed.data as Prisma.InputJsonValue,
    });
    sendData(res, 200, { material });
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
  .refine((d) => Boolean(d.email || d.phone), { path: ["email"], message: "Give an email or a phone number" })
  // A partnership or business request has to say who it's from.
  .refine((d) => d.kind === "CONTACT" || Boolean(d.organizationName), {
    path: ["organizationName"],
    message: "Give the name of your organisation",
  })
  .refine((d) => !d.phone || normalizeBdPhone(d.phone) !== null, {
    path: ["phone"],
    message: "Give a valid Bangladeshi mobile number",
  });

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
        phone: phone ? normalizeBdPhone(phone) : null,
        organizationName: organizationName || null,
        organizationType: organizationType || null,
      },
    });
    sendData(res, 201, { ok: true });
  }),
);
