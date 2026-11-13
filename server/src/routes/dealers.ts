import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { HandoverStatus, PaymentMethod, WasteCategory } from "@prisma/client";
import { env } from "../lib/env";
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
import { createNotification } from "../lib/notifications";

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
        material: z.nativeEnum(WasteCategory),
        weightKg: z.number().positive().max(10000),
        pricePerKg: z.number().min(0).max(5000).optional(),
        grade: z.enum(["GRADE_A", "GRADE_B", "MIXED"]).optional(),
      }),
    )
    .min(1),
});

async function ensureDefaultDemoDealers() {
  // Demo data only: never seed fake "approved" businesses into a real database.
  if (env.NODE_ENV === "production") return;
  const count = await prisma.user.count({ where: { role: "DEALER" } });
  if (count > 0) return;

  try {
    await prisma.user.create({
      data: {
        email: "dhaka.green.recycler@circuvo.demo",
        phone: "+8801711009901",
        fullName: "Dhaka Green Polymer & Metal Recycling Ltd.",
        role: "DEALER",
        isEmailVerified: true,
        preferredLocale: "en",
        cityCorporation: "DNCC",
        formattedAddress: "Tejgaon Industrial Area, Dhaka 1208",
        dealerProfile: {
          create: {
            businessName: "Dhaka Green Polymer & Metal Recycling Ltd.",
            businessType: "RECYCLER",
            tradeLicenseNumber: "TRAD/DNCC/048291/2025",
            serviceArea: "Tejgaon / Mirpur / Uttara",
            formattedAddress: "Tejgaon Industrial Area, Dhaka 1208",
            acceptedCategories: ["PLASTIC", "METAL", "PAPER", "ELECTRONIC"],
            buyingRates: {
              PLASTIC: 34,
              METAL: 62,
              PAPER: 20,
              ELECTRONIC: 135,
              GLASS: 10,
            },
            verificationStatus: "APPROVED",
            verificationReviewedAt: new Date(),
          },
        },
      },
    });

    await prisma.user.create({
      data: {
        email: "buriganga.scrap.hub@circuvo.demo",
        phone: "+8801711009902",
        fullName: "Buriganga Bhangari & Paper Hub",
        role: "DEALER",
        isEmailVerified: true,
        preferredLocale: "bn",
        cityCorporation: "DSCC",
        formattedAddress: "Postogola Industrial Zone, Dhaka 1204",
        dealerProfile: {
          create: {
            businessName: "Buriganga Bhangari & Paper Hub",
            businessType: "SCRAP_DEALER",
            tradeLicenseNumber: "TRAD/DSCC/091420/2025",
            serviceArea: "Dhanmondi / Jatrabari / Motijheel",
            formattedAddress: "Postogola Industrial Zone, Dhaka 1204",
            acceptedCategories: ["PAPER", "PLASTIC", "GLASS", "METAL"],
            buyingRates: {
              PAPER: 22,
              PLASTIC: 31,
              GLASS: 11,
              METAL: 58,
            },
            verificationStatus: "APPROVED",
            verificationReviewedAt: new Date(),
          },
        },
      },
    });
  } catch {
    // Ignore unique constraint race if called concurrently
  }
}

// 1. Directory of Scrap Dealers & Recyclers (Pathway A buyers)
dealersRouter.get(
  "/",
  requireAuth,
  requireRole("COLLECTOR", "ADMIN"),
  asyncHandler(async (req: Request, res: Response) => {
    await ensureDefaultDemoDealers();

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
      },
    });

    sendData(res, 200, { profile: updated });
  }),
);

// 4. Available Collector Supply (for Dealers to inspect available stock in the network)
dealersRouter.get(
  "/supply",
  requireAuth,
  requireRole("DEALER", "ADMIN"),
  asyncHandler(async (_req: Request, res: Response) => {
    const stocks = await prisma.collectorStock.findMany({
      where: { weightKg: { gt: 0.1 } },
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
        materials: { material: WasteCategory; weightKg: number }[];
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
          serviceArea: row.collector.collectorProfile?.serviceArea || "Dhaka",
          vehicleType: row.collector.collectorProfile?.vehicleType || "BICYCLE_VAN",
          averageRating: row.collector.collectorProfile?.averageRating ?? null,
          isAvailable: row.collector.collectorProfile?.isAvailable ?? true,
          totalWeightKg: w,
          materials: [{ material: row.material, weightKg: w }],
        });
      }
    }

    sendData(res, 200, { supply: Array.from(groupedByCollector.values()) });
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
        ? "VERIFIED_RECYCLING"
        : dealer.dealerProfile.businessType === "AGGREGATOR"
          ? "SORTED_AGGREGATED"
          : "AGGREGATED_TRADED";

    const enrichedMaterials = items.map((item) => {
      const rate = item.pricePerKg ?? dealerRates[item.material] ?? DEFAULT_BUYING_RATES[item.material] ?? 15;
      const weightKg = Math.round(item.weightKg * 100) / 100;
      const subtotalBdt = Math.round(weightKg * rate);
      return {
        material: item.material,
        weightKg,
        pricePerKg: rate,
        subtotalBdt,
        grade: item.grade ?? "GRADE_A",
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

// 7. Dealer Accepts Commercial Sale (verifies received weight and deducts from CollectorStock)
dealersRouter.post(
  "/transactions/:id/accept",
  requireAuth,
  requireRole("DEALER", "ADMIN"),
  requireCsrf,
  asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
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

    const updated = await prisma.$transaction(async (tx) => {
      const { count } = await tx.dealerTransaction.updateMany({
        where: { id, status: HandoverStatus.PENDING },
        data: { status: HandoverStatus.ACCEPTED, completedAt: new Date() },
      });
      if (count === 0) return null;

      const materials = Array.isArray(txRecord.materials)
        ? (txRecord.materials as { material: WasteCategory; weightKg: number }[])
        : [];
      await removeFromStock(
        tx,
        txRecord.collectorId,
        materials.filter((m) => m && typeof m.weightKg === "number"),
      );
      await recordVerifiedTransferTowardPrograms(
        tx,
        txRecord.collector.cityCorporation,
        txRecord.collector.collectorProfile?.serviceArea,
        txRecord.totalWeightKg,
      );
      return tx.dealerTransaction.findUniqueOrThrow({ where: { id } });
    });

    if (!updated) {
      sendError(res, 409, "CONFLICT", "Transaction was already processed.");
      return;
    }

    void invalidateAdminOverviewCache();
    const buyerName = txRecord.dealer.dealerProfile?.businessName || txRecord.dealer.fullName;
    void createNotification({
      userId: txRecord.collectorId,
      type: "GENERIC",
      title: "Scrap Sale Verified & Completed",
      message: `${buyerName} verified and accepted your ${txRecord.totalWeightKg} kg material transfer for ৳${txRecord.totalAmountBdt.toLocaleString()}.`,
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
    void createNotification({
      userId: txRecord.collectorId,
      type: "GENERIC",
      title: "Scrap Sale Offer Declined",
      message: `Your ${txRecord.totalWeightKg} kg material sale request was declined (${reason}). Your stock remains available in inventory.`,
      url: "/collector/buyers",
    });

    sendData(res, 200, { transaction: updated });
  }),
);
