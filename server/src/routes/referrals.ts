import { Router } from "express";
import { randomBytes } from "node:crypto";
import { requireAuth, requireRole } from "../lib/rbac";
import { asyncHandler } from "../lib/asyncHandler";
import { prisma } from "../lib/prisma";
import { sendData, sendError } from "../lib/apiResponse";
import { paginateResults, paginationArgs, paginationQuerySchema } from "../lib/pagination";
import { normalizeLocale } from "../lib/serverI18n";
import { sendValidationError } from "../lib/validationError";

export const referralsRouter = Router();

type ReferralPickupCode = "PENDING" | "IN_PROGRESS" | "NO_QUALIFIED_PICKUP" | "COMPLETED";
type ReferralRewardCode = "REWARDED" | "PENDING_APPROVAL" | "WAITING";

const PICKUP_LABELS: Record<"en" | "bn", Record<ReferralPickupCode, string>> = {
  en: {
    PENDING: "Pending",
    IN_PROGRESS: "In Progress",
    NO_QUALIFIED_PICKUP: "No Qualified Pickup",
    COMPLETED: "Completed",
  },
  bn: {
    PENDING: "অপেক্ষমান",
    IN_PROGRESS: "চলমান",
    NO_QUALIFIED_PICKUP: "যোগ্য পিকআপ নেই",
    COMPLETED: "সম্পন্ন",
  },
};

const REWARD_LABELS: Record<"en" | "bn", Record<ReferralRewardCode, string>> = {
  en: {
    REWARDED: "Rewarded",
    PENDING_APPROVAL: "Pending Approval",
    WAITING: "Waiting",
  },
  bn: {
    REWARDED: "পুরস্কৃত",
    PENDING_APPROVAL: "অনুমোদনের অপেক্ষায়",
    WAITING: "অপেক্ষায়",
  },
};

referralsRouter.get(
  "/dashboard",
  requireAuth,
  // Only households invite and earn referral points.
  requireRole("USER"),
  asyncHandler(async (req, res) => {
    const parsedQuery = paginationQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      sendValidationError(res, parsedQuery.error);
      return;
    }

    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        referralCode: true,
        successfulReferrals: true,
        referralPointsEarned: true,
        milestonesClaimed: true,
        fullName: true,
        preferredLocale: true,
      },
    });

    if (!user) {
      sendError(res, 404, "NOT_FOUND", "User not found.");
      return;
    }

    if (!user.referralCode) {
      const newReferralCode = `${user.fullName.split(" ")[0].replace(/[^A-Za-z]/g, "").substring(0, 4).toUpperCase()}${randomBytes(2).toString("hex").toUpperCase()}`;
      await prisma.user.update({
        where: { id: userId },
        data: { referralCode: newReferralCode },
      });
      user.referralCode = newReferralCode;
    }

    const [friendsInvited, referredUsers] = await Promise.all([
      prisma.user.count({ where: { referredById: userId } }),
      prisma.user.findMany({
        where: { referredById: userId },
        select: {
          id: true,
          fullName: true,
          createdAt: true,
          referralRewardClaimed: true,
          pickupRequestsMade: {
            where: { status: { not: "CANCELLED" } },
            select: {
              status: true,
              createdAt: true,
              items: {
                select: {
                  exactWeightKg: true,
                },
              },
            },
            orderBy: { createdAt: "asc" },
            take: 25,
          },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...paginationArgs(parsedQuery.data),
      }),
    ]);

    const { items: pageFriends, nextCursor } = paginateResults(referredUsers, parsedQuery.data.limit);
    const locale = normalizeLocale(user.preferredLocale);

    const history = pageFriends.map((friend) => {
      const firstVerifiedPickup = friend.pickupRequestsMade.find(
        (p) => p.status === "COMPLETED" && p.items.reduce((sum, i) => sum + (i.exactWeightKg || 0), 0) >= 5,
      );

      let firstPickupStatusCode: ReferralPickupCode = "PENDING";
      if (firstVerifiedPickup) {
        firstPickupStatusCode = "COMPLETED";
      } else if (friend.pickupRequestsMade.length > 0) {
        if (friend.pickupRequestsMade.some((p) => p.status !== "COMPLETED")) {
          firstPickupStatusCode = "IN_PROGRESS";
        } else {
          firstPickupStatusCode = "NO_QUALIFIED_PICKUP";
        }
      }

      const rewardStatusCode: ReferralRewardCode = friend.referralRewardClaimed
        ? "REWARDED"
        : firstPickupStatusCode === "COMPLETED"
          ? "PENDING_APPROVAL"
          : "WAITING";

      return {
        id: friend.id,
        friendName: friend.fullName,
        registrationDate: friend.createdAt,
        firstPickupStatus: PICKUP_LABELS[locale][firstPickupStatusCode],
        firstPickupStatusCode,
        rewardStatus: REWARD_LABELS[locale][rewardStatusCode],
        rewardStatusCode,
        greenPointsEarned: friend.referralRewardClaimed ? "+100" : "0",
      };
    });

    sendData(res, 200, {
      referralCode: user.referralCode,
      friendsInvited,
      successfulReferrals: user.successfulReferrals,
      referralPointsEarned: user.referralPointsEarned,
      milestonesClaimed: user.milestonesClaimed,
      history,
      nextCursor,
    });
  }),
);
