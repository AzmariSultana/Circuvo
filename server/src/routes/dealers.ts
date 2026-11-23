import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { HandoverStatus, MaterialGrade, PaymentMethod, WasteCategory } from "@prisma/client";
import { familyOf, getMaterials, materialKeySchema } from "../lib/materials";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, requireRole } from "../lib/rbac";
import { requireCsrf } from "../lib/csrf";
import { sendData, sendError } from "../lib/apiResponse";
import { sendValidationError } from "../lib/validationError";
import {
  getCollectorStockWithCommitments,
  recordVerifiedTransferTowardPrograms,
  removeFromStock,
} from "../lib/collectorStock";
import { invalidateAdminOverviewCache } from "../lib/adminOverview";
import { invalidateAccountApproval } from "../lib/accountApproval";
import { createNotification } from "../lib/notifications";
import { recordActorAudit } from "../lib/adminAudit";
import { feeFor, getPlatformFees } from "../lib/catalog";

export const dealersRouter = Router();

const DEFAULT_BUYING_RATES: Record<WasteCategory, number> = {
  PLASTIC: 32,
  PAPER: 18,
  METAL: 58,
  GLASS: 8,
  ELECTRONIC: 120,
  ORGANIC: 5,
  OTHER: 12,
};

/**
 * Dealer's per-kg rate for a material key: their own rate for it, else for a sub-type today's household
 * price (so copper is never bought at the iron rate), else their family rate, else the default.
 */
function dealerRateFor(rates: Record<string, number>, key: string, materialPrices: Map<string, number | null>): number {
  const family = familyOf(key);
  return (
    rates[key] ??
    (key !== family ? (materialPrices.get(key) ?? undefined) : undefined) ??
    rates[family] ??
    DEFAULT_BUYING_RATES[family as keyof typeof DEFAULT_BUYING_RATES] ??
    15
  );
}

const updateDealerProfileSchema = z.object({
  businessName: z.string().trim().min(1).max(120).optional(),
  businessType: z.enum(["SCRAP_DEALER", "RECYCLER", "AGGREGATOR"]).optional(),
  tradeLicenseNumber: z.string().trim().max(80).optional(),
  serviceArea: z.string().trim().max(120).optional(),
  formattedAddress: z.string().trim().max(240).optional(),
  acceptedCategories: z.array(z.nativeEnum(WasteCategory)).optional(),
  buyingRates: z.record(z.string(), z.number().min(0).max(5000)).optional(),
});

const createDealerTransactionSchema = z.object({
  dealerId: z.string().min(1),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  notes: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        material: materialKeySchema,
        weightKg: z.number().positive().max(10000),
        pricePerKg: z.number().min(0).max(5000).optional(),
        grade: z.nativeEnum(MaterialGrade).optional(),
      }),
    )
    .min(1),
});

// 1. Directory of Scrap Dealers & Recyclers (Pathway A buyers)
dealersRouter.get(
  "/",
  requireAuth,
  requireRole("COLLECTOR", "ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {

    const categoryFilter = Object.values(WasteCategory).includes(req.query.category as WasteCategory)
      ? (req.query.category as WasteCategory)
      : undefined;

    const dealers = await prisma.user.findMany({
      where: {
        role: "DEALER",
        isBanned: false,
        // Only admin-approved businesses are shown to (and can be picked by) collectors.
        dealerProfile: {
          is: {
            verificationStatus: "APPROVED",
            ...(categoryFilter ? { acceptedCategories: { has: categoryFilter } } : {}),
          },
        },
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        email: true,
        avatarUrl: true,
        cityCorporation: true,
        formattedAddress: true,
        dealerProfile: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const formatted = dealers
      .filter((d) => d.dealerProfile)
      .map((d) => {
        const p = d.dealerProfile!;
        const rates = (p.buyingRates as Record<string, number> | null) ?? DEFAULT_BUYING_RATES;
        return {
          id: d.id,
          fullName: d.fullName,
          businessName: p.businessName || d.fullName,
          businessType: p.businessType,
          tradeLicenseNumber: p.tradeLicenseNumber,
          serviceArea: p.serviceArea || "Dhaka",
          formattedAddress: p.formattedAddress || d.formattedAddress || "Dhaka, Bangladesh",
          phone: d.phone,
          email: d.email,
          avatarUrl: d.avatarUrl,
          cityCorporation: d.cityCorporation,
          acceptedCategories:
            p.acceptedCategories.length > 0
              ? p.acceptedCategories
              : (["PLASTIC", "PAPER", "METAL", "GLASS"] as WasteCategory[]),
          buyingRates: rates,
          verificationStatus: p.verificationStatus,
        };
      });

    sendData(res, 200, { dealers: formatted });
  }),
);

// 2. Dealer's own dashboard summary & profile
dealersRouter.get(
  "/me",
  requireAuth,
  requireRole("DEALER"),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.user!.id;

    let profile = await prisma.dealerProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      const dbUser = await prisma.user.findUnique({ where: { id: userId }, select: { fullName: true } });
      profile = await prisma.dealerProfile.create({
        data: {
          userId,
          businessName: dbUser?.fullName ?? "Recycling Enterprise",
          businessType: "SCRAP_DEALER",
          serviceArea: "Dhaka",
          acceptedCategories: ["PLASTIC", "PAPER", "METAL", "GLASS", "ELECTRONIC"],
          buyingRates: DEFAULT_BUYING_RATES,
          verificationStatus: "PENDING",
        },
      });
    }

    const transactions = await prisma.dealerTransaction.findMany({
      where: { dealerId: userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        collector: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            collectorProfile: {
              select: { serviceArea: true, vehicleType: true, averageRating: true },
            },
          },
        },
      },
    });

    const acceptedTx = transactions.filter((t) => t.status === "ACCEPTED");
    const pendingTx = transactions.filter((t) => t.status === "PENDING");

    const totalPurchasedKg =
      Math.round(acceptedTx.reduce((sum, t) => sum + t.totalWeightKg, 0) * 100) / 100;
    const totalExpenditureBdt = Math.round(acceptedTx.reduce((sum, t) => sum + t.totalAmountBdt, 0));

    const inventoryByMaterial: Record<string, number> = {};
    for (const tx of acceptedTx) {
      const items = Array.isArray(tx.materials)
        ? (tx.materials as { material: string; weightKg: number }[])
        : [];
      for (const item of items) {
        if (item?.material && typeof item.weightKg === "number") {
          inventoryByMaterial[item.material] =
            Math.round(((inventoryByMaterial[item.material] ?? 0) + item.weightKg) * 100) / 100;
        }
      }
    }

    // Build 6-month purchase trend for the Recycler Dashboard chart
    const now = new Date();
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const purchaseTrend: { month: string; weightKg: number; amountBdt: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const nextD = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const monthTx = acceptedTx.filter((t) => {
        const dt = t.completedAt ?? t.createdAt;
        return dt >= d && dt < nextD;
      });
      purchaseTrend.push({
        month: monthNames[d.getMonth()],
        weightKg: Math.round(monthTx.reduce((s, t) => s + t.totalWeightKg, 0) * 10) / 10,
        amountBdt: Math.round(monthTx.reduce((s, t) => s + t.totalAmountBdt, 0)),
      });
    }

    sendData(res, 200, {
      profile: {
        ...profile,
        buyingRates: (profile.buyingRates as Record<string, number> | null) ?? DEFAULT_BUYING_RATES,
      },
      summary: {
        totalPurchasedKg,
        totalExpenditureBdt,
        pendingRequestsCount: pendingTx.length,
        completedTransactionsCount: acceptedTx.length,
        currentInventoryKg: totalPurchasedKg,
        inventoryByMaterial,
      },
      purchaseTrend,
      recentTransactions: transactions.slice(0, 10),
    });
  }),
);

// 3. Update Dealer Profile & Buying Rates
dealersRouter.patch(
  "/me",
  requireAuth,
  requireRole("DEALER"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = updateDealerProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const userId = req.user!.id;
    const {
      businessName,
      businessType,
      tradeLicenseNumber,
      serviceArea,
      formattedAddress,
      acceptedCategories,
      buyingRates,
    } = parsed.data;

    // Business identity an admin checked: changing it sends an approved dealer back to review
    // (locked until approved again). A rejected dealer editing their profile is re-applying.
    const before = await prisma.dealerProfile.findUnique({
      where: { userId },
      select: { verificationStatus: true, businessName: true, businessType: true, tradeLicenseNumber: true },
    });
    const sensitive = before
      ? (["businessName", "businessType", "tradeLicenseNumber"] as const).filter(
          (f) => parsed.data[f] !== undefined && parsed.data[f] !== before[f],
        )
      : [];
    const backToReview =
      (before?.verificationStatus === "APPROVED" && sensitive.length > 0) || before?.verificationStatus === "REJECTED";

    const updated = await prisma.dealerProfile.upsert({
      where: { userId },
      create: {
        userId,
        businessName: businessName ?? "Recycling Enterprise",
        businessType: businessType ?? "SCRAP_DEALER",
        tradeLicenseNumber: tradeLicenseNumber ?? "",
        serviceArea: serviceArea ?? "Dhaka",
        formattedAddress: formattedAddress ?? null,
        acceptedCategories: acceptedCategories ?? ["PLASTIC", "PAPER", "METAL", "GLASS"],
        buyingRates: buyingRates ?? DEFAULT_BUYING_RATES,
      },
      update: {
        ...(businessName !== undefined ? { businessName } : {}),
        ...(businessType !== undefined ? { businessType } : {}),
        ...(tradeLicenseNumber !== undefined ? { tradeLicenseNumber } : {}),
        ...(serviceArea !== undefined ? { serviceArea } : {}),
        ...(formattedAddress !== undefined ? { formattedAddress } : {}),
        ...(acceptedCategories !== undefined ? { acceptedCategories } : {}),
        ...(buyingRates !== undefined ? { buyingRates } : {}),
        ...(backToReview ? { verificationStatus: "PENDING" as const, verificationRejectionReason: null } : {}),
      },
    });

    void recordActorAudit(req.user!, {
      action: "DEALER_PROFILE_UPDATE",
      entityType: "DEALER",
      entityId: req.user!.id,
      // Keep the approved values so the admin can see what changed.
      metadata: {
        fields: Object.keys(parsed.data),
        ...(sensitive.length > 0 && before ? { previous: Object.fromEntries(sensitive.map((f) => [f, before[f]])) } : {}),
      },
    });
    if (backToReview && before?.verificationStatus === "APPROVED") {
      await invalidateAccountApproval(userId);
      void invalidateAdminOverviewCache();
      void createNotification({
        userId,
        type: "VERIFICATION_UPDATE",
        template: { kind: "ACCOUNT_CHANGES_IN_REVIEW", role: "DEALER" },
        url: "/dealer/profile",
      });
    } else if (backToReview) {
      void invalidateAdminOverviewCache();
    }
    sendData(res, 200, { profile: updated });
  }),
);

// 4. Available Collector Supply (for Dealers to inspect available stock in the network)
/** A dealer's offer the collector hasn't agreed to or declined yet (same rule as loadOfferForCollector). */
const awaitingAnswer = { initiatedBy: "DEALER", status: HandoverStatus.PENDING, collectorAgreedAt: null } as const;

dealersRouter.get(
  "/supply",
  requireAuth,
  requireRole("DEALER", "ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    const stocks = await prisma.collectorStock.findMany({
      // Only approved, active collectors are shown to buyers.
      where: {
        weightKg: { gt: 0.1 },
        collector: { isBanned: false, collectorProfile: { is: { verificationStatus: "APPROVED" } } },
      },
      include: {
        collector: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            cityCorporation: true,
            collectorProfile: {
              select: {
                serviceArea: true,
                vehicleType: true,
                averageRating: true,
                verificationStatus: true,
                isAvailable: true,
              },
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });

    const groupedByCollector = new Map<
      string,
      {
        collectorId: string;
        collectorName: string;
        phone: string | null;
        serviceArea: string;
        vehicleType: string;
        averageRating: number | null;
        isAvailable: boolean;
        totalWeightKg: number;
        materials: { material: string; weightKg: number }[];
      }
    >();

    for (const row of stocks) {
      const existing = groupedByCollector.get(row.collectorId);
      const w = Math.round(row.weightKg * 100) / 100;
      if (existing) {
        existing.totalWeightKg = Math.round((existing.totalWeightKg + w) * 100) / 100;
        existing.materials.push({ material: row.material, weightKg: w });
      } else {
        groupedByCollector.set(row.collectorId, {
          collectorId: row.collectorId,
          collectorName: row.collector.fullName,
          phone: row.collector.phone,
          serviceArea: row.collector.collectorProfile?.serviceArea || "",
          vehicleType: row.collector.collectorProfile?.vehicleType || "BICYCLE_VAN",
          averageRating: row.collector.collectorProfile?.averageRating ?? null,
          isAvailable: row.collector.collectorProfile?.isAvailable ?? true,
          totalWeightKg: w,
          materials: [{ material: row.material, weightKg: w }],
        });
      }
    }

    // A dealer's offer still waiting for the collector's answer: the list shows "Offer sent" instead of the button.
    const waiting =
      req.user!.role === "DEALER"
        ? await prisma.dealerTransaction.findMany({
            where: { ...awaitingAnswer, dealerId: req.user!.id, collectorId: { in: [...groupedByCollector.keys()] } },
            select: { collectorId: true },
          })
        : [];
    const offered = new Set(waiting.map((w) => w.collectorId));

    sendData(res, 200, {
      supply: Array.from(groupedByCollector.values(), (s) => ({ ...s, hasPendingOffer: offered.has(s.collectorId) })),
    });
  }),
);

// 5. List Commercial Transactions (Pathway A: Collector <-> Dealer)
dealersRouter.get(
  "/transactions",
  requireAuth,
  requireRole("COLLECTOR", "DEALER", "ADMIN", "GOVERNMENT"),
  asyncHandler(async (req: Request, res: Response) => {
    const { id: userId, role } = req.user!;
    const statusFilter = Object.values(HandoverStatus).includes(req.query.status as HandoverStatus)
      ? (req.query.status as HandoverStatus)
      : undefined;

    const where = {
      ...(role === "COLLECTOR" ? { collectorId: userId } : {}),
      ...(role === "DEALER" ? { dealerId: userId } : {}),
      ...(statusFilter ? { status: statusFilter } : {}),
    };

    const transactions = await prisma.dealerTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        collector: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            collectorProfile: { select: { serviceArea: true, vehicleType: true } },
          },
        },
        dealer: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            dealerProfile: { select: { businessName: true, businessType: true, serviceArea: true } },
          },
        },
      },
    });

    sendData(res, 200, { transactions });
  }),
);

// 6. Collector initiates a Commercial Sale to a Dealer (Pathway A)
dealersRouter.post(
  "/transactions",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = createDealerTransactionSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const collectorId = req.user!.id;
    const { dealerId, paymentMethod, notes, items } = parsed.data;

    const dealer = await prisma.user.findFirst({
      where: { id: dealerId, role: "DEALER", isBanned: false, dealerProfile: { is: { verificationStatus: "APPROVED" } } },
      include: { dealerProfile: true },
    });

    if (!dealer || !dealer.dealerProfile) {
      sendError(res, 404, "DEALER_NOT_FOUND", "Selected scrap dealer / recycler was not found.");
      return;
    }

    const [stockCommitment, collectorUser] = await Promise.all([
      getCollectorStockWithCommitments(collectorId),
      prisma.user.findUnique({ where: { id: collectorId }, select: { fullName: true } }),
    ]);
    const availableStockMap = new Map(stockCommitment.stock.map((s) => [s.material, s.availableKg]));

    for (const item of items) {
      const available = availableStockMap.get(item.material) ?? 0;
      if (item.weightKg > available + 0.01) {
        sendError(
          res,
          400,
          "INSUFFICIENT_STOCK",
          `Insufficient uncommitted ${item.material} stock. Available: ${available} kg (committed to pending transfers: ${Math.round(((stockCommitment.pendingHandoverKg + stockCommitment.pendingDealerSaleKg) || 0) * 100) / 100} kg), requested: ${item.weightKg} kg.`,
        );
        return;
      }
    }

    const dealerRates =
      (dealer.dealerProfile.buyingRates as Record<string, number> | null) ?? DEFAULT_BUYING_RATES;
    const processingStage =
      dealer.dealerProfile.businessType === "RECYCLER"
        ? "SOLD_TO_RECYCLER"
        : dealer.dealerProfile.businessType === "AGGREGATOR"
          ? "SORTED_AGGREGATED"
          : "AGGREGATED_TRADED";

    const materialPrices = new Map((await getMaterials()).map((m) => [m.key, m.pricePerKgMax]));
    const enrichedMaterials = items.map((item) => {
      // Always the dealer's own published rate; a price sent by the client is ignored.
      const rate = dealerRateFor(dealerRates, item.material, materialPrices);
      const weightKg = Math.round(item.weightKg * 100) / 100;
      const subtotalBdt = Math.round(weightKg * rate);
      return {
        material: item.material,
        weightKg,
        pricePerKg: rate,
        subtotalBdt,
        ...(item.grade ? { grade: item.grade } : {}),
        processingStage,
      };
    });

    const totalWeightKg =
      Math.round(enrichedMaterials.reduce((acc, m) => acc + m.weightKg, 0) * 100) / 100;
    const totalAmountBdt = Math.round(enrichedMaterials.reduce((acc, m) => acc + m.subtotalBdt, 0));

    const transaction = await prisma.dealerTransaction.create({
      data: {
        collectorId,
        dealerId,
        status: HandoverStatus.PENDING,
        totalWeightKg,
        totalAmountBdt,
        paymentMethod,
        materials: enrichedMaterials,
        notes: notes ?? null,
      },
      include: {
        dealer: {
          select: {
            id: true,
            fullName: true,
            dealerProfile: { select: { businessName: true, serviceArea: true } },
          },
        },
      },
    });

    void invalidateAdminOverviewCache();
    void createNotification({
      userId: dealerId,
      type: "GENERIC",
      title: "New Scrap Sale Offer Received",
      message: `${collectorUser?.fullName || "A verified collector"} offered ${totalWeightKg} kg of recyclable material (৳${totalAmountBdt.toLocaleString()}). Review and verify weight in your Dealer Portal.`,
      url: "/dealer/transactions",
    });

    sendData(res, 201, { transaction });
  }),
);

// 7. Dealer verifies delivery: records received weights/grades, payment, moves stock into dealer inventory.
const acceptDealerTransactionSchema = z.object({
  receivedMaterials: z
    .array(
      z.object({
        material: materialKeySchema,
        weightKg: z.number().min(0).max(10000),
        grade: z.nativeEnum(MaterialGrade).optional(),
      }),
    )
    .max(10)
    .optional(),
  paid: z.boolean().optional(),
});

type StoredMaterial = { material: string; weightKg: number; pricePerKg: number; subtotalBdt: number; grade?: string };

dealersRouter.post(
  "/transactions/:id/accept",
  requireAuth,
  requireRole("DEALER", "ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const parsed = acceptDealerTransactionSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const txRecord = await prisma.dealerTransaction.findUnique({
      where: { id },
      include: {
        collector: {
          select: {
            cityCorporation: true,
            collectorProfile: { select: { serviceArea: true } },
          },
        },
        dealer: {
          select: {
            fullName: true,
            dealerProfile: { select: { businessName: true } },
          },
        },
      },
    });

    if (!txRecord) {
      sendError(res, 404, "NOT_FOUND", "Transaction not found.");
      return;
    }

    if (req.user!.role === "DEALER" && txRecord.dealerId !== req.user!.id) {
      sendError(res, 403, "FORBIDDEN", "Not authorized to review this transaction.");
      return;
    }

    if (txRecord.status !== HandoverStatus.PENDING) {
      sendError(res, 400, "BAD_REQUEST", `Transaction is already ${txRecord.status}.`);
      return;
    }
    if (txRecord.initiatedBy === "DEALER" && !txRecord.collectorAgreedAt) {
      sendError(res, 409, "COLLECTOR_NOT_AGREED", "The collector has not agreed to this purchase offer yet.");
      return;
    }

    const offered: StoredMaterial[] = Array.isArray(txRecord.materials)
      ? (txRecord.materials as StoredMaterial[]).filter((m) => m && typeof m.weightKg === "number")
      : [];
    // Weights actually received at the depot; price per kg stays as agreed.
    const received: StoredMaterial[] = parsed.data.receivedMaterials
      ? parsed.data.receivedMaterials
          .map((r): StoredMaterial | null => {
            const o = offered.find((m) => m.material === r.material);
            if (!o) return null;
            const weightKg = Math.round(Math.min(r.weightKg, o.weightKg) * 100) / 100;
            return { ...o, weightKg, subtotalBdt: Math.round(weightKg * o.pricePerKg), grade: r.grade ?? o.grade };
          })
          .filter((m): m is StoredMaterial => m !== null && m.weightKg > 0)
      : offered;
    if (received.length === 0) {
      sendError(res, 400, "NOTHING_RECEIVED", "Record at least one received material, or decline the transaction.");
      return;
    }
    const receivedWeightKg = Math.round(received.reduce((a, m) => a + m.weightKg, 0) * 100) / 100;
    const totalAmountBdt = Math.round(received.reduce((a, m) => a + m.subtotalBdt, 0));
    const { dealerFeePercent } = await getPlatformFees();
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const { count } = await tx.dealerTransaction.updateMany({
        where: { id, status: HandoverStatus.PENDING },
        data: {
          status: HandoverStatus.ACCEPTED,
          completedAt: now,
          receivedMaterials: received,
          receivedWeightKg,
          totalAmountBdt,
          platformFeeBdt: feeFor(totalAmountBdt, dealerFeePercent),
          ...(parsed.data.paid ? { paidAt: now } : {}),
        },
      });
      if (count === 0) return null;

      await removeFromStock(tx, txRecord.collectorId, received);
      for (const m of received) {
        await tx.dealerInventory.upsert({
          where: { dealerId_material: { dealerId: txRecord.dealerId, material: m.material } },
          update: { weightKg: { increment: m.weightKg }, acquisitionCostBdt: { increment: m.subtotalBdt } },
          create: { dealerId: txRecord.dealerId, material: m.material, weightKg: m.weightKg, acquisitionCostBdt: m.subtotalBdt },
        });
      }
      await recordVerifiedTransferTowardPrograms(
        tx,
        txRecord.collector.cityCorporation,
        txRecord.collector.collectorProfile?.serviceArea,
        receivedWeightKg,
      );
      return tx.dealerTransaction.findUniqueOrThrow({ where: { id } });
    });

    if (!updated) {
      sendError(res, 409, "CONFLICT", "Transaction was already processed.");
      return;
    }

    void invalidateAdminOverviewCache();
    void recordActorAudit(req.user!, {
      action: "DEALER_TRANSACTION_ACCEPT",
      entityType: "DEALER_TRANSACTION",
      entityId: id,
      metadata: { receivedWeightKg, totalAmountBdt, paid: Boolean(parsed.data.paid) },
    });
    const buyerName = txRecord.dealer.dealerProfile?.businessName || txRecord.dealer.fullName;
    void createNotification({
      userId: txRecord.collectorId,
      type: "GENERIC",
      title: "Scrap sale completed",
      message: `${buyerName} verified ${receivedWeightKg} kg and recorded ৳${totalAmountBdt} for your material.`,
      url: "/collector/buyers",
    });

    sendData(res, 200, { transaction: updated });
  }),
);

// 8. Dealer Rejects Commercial Sale
dealersRouter.post(
  "/transactions/:id/reject",
  requireAuth,
  requireRole("DEALER", "ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const reason =
      typeof req.body?.reason === "string" && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 500)
        : "Declined by dealer";

    const txRecord = await prisma.dealerTransaction.findUnique({ where: { id } });
    if (!txRecord) {
      sendError(res, 404, "NOT_FOUND", "Transaction not found.");
      return;
    }

    if (req.user!.role === "DEALER" && txRecord.dealerId !== req.user!.id) {
      sendError(res, 403, "FORBIDDEN", "Not authorized to review this transaction.");
      return;
    }

    if (txRecord.status !== HandoverStatus.PENDING) {
      sendError(res, 400, "BAD_REQUEST", `Transaction is already ${txRecord.status}.`);
      return;
    }

    const updated = await prisma.dealerTransaction.update({
      where: { id },
      data: {
        status: HandoverStatus.REJECTED,
        rejectionReason: reason,
      },
    });

    void invalidateAdminOverviewCache();
    void recordActorAudit(req.user!, {
      action: "DEALER_TRANSACTION_REJECT",
      entityType: "DEALER_TRANSACTION",
      entityId: id,
      reason,
    });
    void createNotification({
      userId: txRecord.collectorId,
      type: "GENERIC",
      title: txRecord.initiatedBy === "DEALER" ? "Offer withdrawn" : "Scrap Sale Offer Declined",
      message:
        txRecord.initiatedBy === "DEALER"
          ? `The buyer withdrew their offer of ৳${txRecord.totalAmountBdt} for ${txRecord.totalWeightKg} kg. Your stock remains available in inventory.`
          : `Your ${txRecord.totalWeightKg} kg material sale request was declined (${reason}). Your stock remains available in inventory.`,
      url: "/collector/buyers",
    });

    sendData(res, 200, { transaction: updated });
  }),
);

// 9. Dealer makes a purchase offer for a collector's listed stock (dealer-initiated, Pathway A).
const dealerOfferSchema = z.object({
  collectorId: z.string().min(1).max(64),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  notes: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        material: materialKeySchema,
        weightKg: z.number().positive().max(10000),
        pricePerKg: z.number().positive().max(5000),
        grade: z.nativeEnum(MaterialGrade).optional(),
      }),
    )
    .min(1)
    .max(10),
});

dealersRouter.post(
  "/offers",
  requireAuth,
  requireRole("DEALER"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const parsed = dealerOfferSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const dealer = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { fullName: true, dealerProfile: { select: { businessName: true, verificationStatus: true } } },
    });
    if (dealer?.dealerProfile?.verificationStatus !== "APPROVED") {
      sendError(res, 403, "DEALER_NOT_APPROVED", "Your business must be approved before making offers.");
      return;
    }
    const { collectorId, items, paymentMethod, notes } = parsed.data;
    const collector = await prisma.user.findFirst({
      where: { id: collectorId, role: "COLLECTOR", isBanned: false, collectorProfile: { is: { verificationStatus: "APPROVED" } } },
      select: { id: true },
    });
    if (!collector) {
      sendError(res, 404, "NOT_FOUND", "Collector not found.");
      return;
    }
    // One open offer per dealer and collector: wait for the answer before offering again.
    const open = await prisma.dealerTransaction.findFirst({
      where: { ...awaitingAnswer, dealerId: req.user!.id, collectorId },
      select: { id: true },
    });
    if (open) {
      sendError(res, 409, "OFFER_ALREADY_EXISTS", "You already sent this collector an offer. Wait for their answer.");
      return;
    }
    const stock = await getCollectorStockWithCommitments(collectorId);
    const available = new Map(stock.stock.map((s) => [s.material, s.availableKg]));
    for (const item of items) {
      if (item.weightKg > (available.get(item.material) ?? 0) + 0.01) {
        sendError(res, 400, "INSUFFICIENT_STOCK", "The collector doesn't have that much of this material available.", {
          material: item.material,
          availableKg: available.get(item.material) ?? 0,
        });
        return;
      }
    }
    const materials = items.map((i) => {
      const weightKg = Math.round(i.weightKg * 100) / 100;
      return {
        material: i.material,
        weightKg,
        pricePerKg: i.pricePerKg,
        subtotalBdt: Math.round(weightKg * i.pricePerKg),
        ...(i.grade ? { grade: i.grade } : {}),
        processingStage: "AGGREGATED_TRADED",
      };
    });
    const transaction = await prisma.dealerTransaction.create({
      data: {
        collectorId,
        dealerId: req.user!.id,
        initiatedBy: "DEALER",
        status: HandoverStatus.PENDING,
        totalWeightKg: Math.round(materials.reduce((a, m) => a + m.weightKg, 0) * 100) / 100,
        totalAmountBdt: Math.round(materials.reduce((a, m) => a + m.subtotalBdt, 0)),
        paymentMethod,
        materials,
        notes: notes ?? null,
      },
    });
    void recordActorAudit(req.user!, {
      action: "DEALER_OFFER_CREATE",
      entityType: "DEALER_TRANSACTION",
      entityId: transaction.id,
      metadata: { collectorId, totalAmountBdt: transaction.totalAmountBdt },
    });
    const buyer = dealer.dealerProfile?.businessName || dealer.fullName;
    void createNotification({
      userId: collectorId,
      type: "GENERIC",
      title: "New offer for your scrap",
      message: `${buyer} offered ৳${transaction.totalAmountBdt} for ${transaction.totalWeightKg} kg. Open Scrap buyers to agree or decline.`,
      url: "/collector/buyers",
    });
    sendData(res, 201, { transaction });
  }),
);

// 10. Collector answers a dealer's offer.
async function loadOfferForCollector(req: Request, res: Response) {
  const tx = await prisma.dealerTransaction.findUnique({ where: { id: req.params.id } });
  if (!tx || tx.collectorId !== req.user!.id) {
    sendError(res, 404, "NOT_FOUND", "Offer not found.");
    return null;
  }
  if (tx.initiatedBy !== "DEALER" || tx.status !== HandoverStatus.PENDING || tx.collectorAgreedAt) {
    sendError(res, 409, "CONFLICT", "This offer can no longer be answered.");
    return null;
  }
  return tx;
}

dealersRouter.post(
  "/transactions/:id/agree",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const tx = await loadOfferForCollector(req, res);
    if (!tx) return;
    const updated = await prisma.dealerTransaction.update({ where: { id: tx.id }, data: { collectorAgreedAt: new Date() } });
    void createNotification({
      userId: tx.dealerId,
      type: "GENERIC",
      title: "Collector agreed to your offer",
      message: `The collector agreed to sell ${tx.totalWeightKg} kg for ৳${tx.totalAmountBdt}. Verify the weight when it arrives.`,
      url: "/dealer/transactions",
    });
    sendData(res, 200, { transaction: updated });
  }),
);

dealersRouter.post(
  "/transactions/:id/decline",
  requireAuth,
  requireRole("COLLECTOR"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const tx = await loadOfferForCollector(req, res);
    if (!tx) return;
    const reason =
      typeof req.body?.reason === "string" && req.body.reason.trim() ? req.body.reason.trim().slice(0, 300) : "Declined by collector";
    const updated = await prisma.dealerTransaction.update({
      where: { id: tx.id },
      data: { status: HandoverStatus.REJECTED, rejectionReason: reason },
    });
    void createNotification({
      userId: tx.dealerId,
      type: "GENERIC",
      title: "Collector declined your offer",
      message: `Your offer of ৳${tx.totalAmountBdt} was declined (${reason}).`,
      url: "/dealer/transactions",
    });
    sendData(res, 200, { transaction: updated });
  }),
);

// 11. Dealer inventory: built from verified purchases; dealer records outflows and storage location.
dealersRouter.get(
  "/inventory",
  requireAuth,
  requireRole("DEALER"),
  asyncHandler(async (req: Request, res: Response) => {
    const inventory = await prisma.dealerInventory.findMany({
      where: { dealerId: req.user!.id },
      orderBy: { material: "asc" },
    });
    sendData(res, 200, { inventory });
  }),
);

const inventoryAdjustSchema = z.object({
  weightKg: z.number().min(0).max(1_000_000),
  storageLocation: z.string().trim().max(160).nullable().optional(),
  reason: z.string().trim().min(3).max(300),
});

dealersRouter.patch(
  "/inventory/:material",
  requireAuth,
  requireRole("DEALER"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const material = req.params.material;
    if (!materialKeySchema.safeParse(material).success) {
      sendError(res, 400, "VALIDATION_INVALID_VALUE", "Unknown material.", { field: "material" });
      return;
    }
    const parsed = inventoryAdjustSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }
    const before = await prisma.dealerInventory.findUnique({
      where: { dealerId_material: { dealerId: req.user!.id, material } },
    });
    const row = await prisma.dealerInventory.upsert({
      where: { dealerId_material: { dealerId: req.user!.id, material } },
      update: {
        weightKg: parsed.data.weightKg,
        ...(parsed.data.storageLocation !== undefined ? { storageLocation: parsed.data.storageLocation } : {}),
      },
      create: {
        dealerId: req.user!.id,
        material,
        weightKg: parsed.data.weightKg,
        storageLocation: parsed.data.storageLocation ?? null,
      },
    });
    void recordActorAudit(req.user!, {
      action: "DEALER_INVENTORY_ADJUST",
      entityType: "DEALER",
      entityId: req.user!.id,
      reason: parsed.data.reason,
      metadata: { material, fromKg: before?.weightKg ?? 0, toKg: parsed.data.weightKg },
    });
    sendData(res, 200, { item: row });
  }),
);

// 12. Suppliers: collectors this dealer has bought from.
dealersRouter.get(
  "/suppliers",
  requireAuth,
  requireRole("DEALER"),
  asyncHandler(async (req: Request, res: Response) => {
    const rows = await prisma.dealerTransaction.groupBy({
      by: ["collectorId"],
      where: { dealerId: req.user!.id, status: HandoverStatus.ACCEPTED },
      _count: { _all: true },
      _sum: { receivedWeightKg: true, totalWeightKg: true, totalAmountBdt: true },
      _max: { completedAt: true },
      orderBy: { _max: { completedAt: "desc" } },
      take: 100,
    });
    const collectors = await prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.collectorId) } },
      select: {
        id: true,
        fullName: true,
        phone: true,
        collectorProfile: { select: { serviceArea: true, vehicleType: true, verificationStatus: true } },
      },
    });
    const byId = new Map(collectors.map((c) => [c.id, c]));
    sendData(res, 200, {
      suppliers: rows.map((r) => {
        const c = byId.get(r.collectorId);
        return {
          collectorId: r.collectorId,
          name: c?.fullName ?? null,
          phone: c?.phone ?? null,
          serviceArea: c?.collectorProfile?.serviceArea ?? null,
          vehicleType: c?.collectorProfile?.vehicleType ?? null,
          verified: c?.collectorProfile?.verificationStatus === "APPROVED",
          purchases: r._count._all,
          totalKg: Math.round((r._sum.receivedWeightKg ?? r._sum.totalWeightKg ?? 0) * 100) / 100,
          totalBdt: Math.round(r._sum.totalAmountBdt ?? 0),
          lastPurchaseAt: r._max.completedAt?.toISOString() ?? null,
        };
      }),
    });
  }),
);

// 13. Purchase reports: monthly volume and spend, material mix, supplier activity (last 6 months).
dealersRouter.get(
  "/reports",
  requireAuth,
  requireRole("DEALER"),
  asyncHandler(async (req: Request, res: Response) => {
    const since = new Date();
    since.setUTCMonth(since.getUTCMonth() - 5, 1);
    since.setUTCHours(0, 0, 0, 0);
    const txs = await prisma.dealerTransaction.findMany({
      where: { dealerId: req.user!.id, status: HandoverStatus.ACCEPTED, completedAt: { gte: since } },
      select: { collectorId: true, completedAt: true, totalAmountBdt: true, materials: true, receivedMaterials: true },
      take: 5000,
    });
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(since);
      d.setUTCMonth(since.getUTCMonth() + i);
      return { month: d.toISOString().slice(0, 7), kg: 0, bdt: 0, purchases: 0, suppliers: new Set<string>() };
    });
    const byMaterial = new Map<string, { kg: number; bdt: number }>();
    for (const t of txs) {
      const m = months.find((x) => x.month === t.completedAt!.toISOString().slice(0, 7));
      const mats = ((t.receivedMaterials ?? t.materials) as StoredMaterial[] | null) ?? [];
      const kg = mats.reduce((a, x) => a + (Number(x.weightKg) || 0), 0);
      if (m) {
        m.kg += kg;
        m.bdt += t.totalAmountBdt;
        m.purchases += 1;
        m.suppliers.add(t.collectorId);
      }
      for (const x of mats) {
        const cur = byMaterial.get(x.material) ?? { kg: 0, bdt: 0 };
        cur.kg += Number(x.weightKg) || 0;
        cur.bdt += Number(x.subtotalBdt) || 0;
        byMaterial.set(x.material, cur);
      }
    }
    const round = (n: number) => Math.round(n * 100) / 100;
    sendData(res, 200, {
      months: months.map((m) => ({ month: m.month, kg: round(m.kg), bdt: Math.round(m.bdt), purchases: m.purchases, activeSuppliers: m.suppliers.size })),
      materials: [...byMaterial.entries()]
        .map(([material, v]) => ({ material, kg: round(v.kg), bdt: Math.round(v.bdt) }))
        .sort((a, b) => b.kg - a.kg),
    });
  }),
);

