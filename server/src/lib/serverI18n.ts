import type { PickupStopReason } from "@prisma/client";

export type AppLocale = "bn" | "en";

const BANGLA_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"] as const;

export function normalizeLocale(value: string | null | undefined): AppLocale {
  return value === "en" ? "en" : "bn";
}

export function toBanglaDigits(text: string): string {
  return text.replace(/\d/g, (digit) => BANGLA_DIGITS[Number(digit)] ?? digit);
}

export function formatLocaleNumber(value: number, locale: AppLocale, maxFractionDigits = 2): string {
  const formatted = value.toLocaleString("en-US", { maximumFractionDigits: maxFractionDigits });
  return locale === "bn" ? toBanglaDigits(formatted) : formatted;
}

export function formatOrderCodeForLocale(orderCode: string, locale: AppLocale): string {
  return locale === "bn" ? toBanglaDigits(orderCode) : orderCode;
}

const STOP_REASON_LABELS: Record<PickupStopReason, { en: string; bn: string }> = {
  UNABLE_TO_COMPLETE: { en: "Unable to complete the pickup", bn: "পিকআপ সম্পন্ন করা সম্ভব হয়নি" },
  CUSTOMER_UNAVAILABLE: { en: "Customer unavailable", bn: "বাসায় কাউকে পাওয়া যায়নি" },
  VEHICLE_PROBLEM: { en: "Vehicle or transportation problem", bn: "গাড়ি বা যাতায়াতে সমস্যা হয়েছে" },
  EMERGENCY: { en: "Emergency", bn: "জরুরি কাজ পড়ে গেছে" },
  ROUTE_SCHEDULING_ISSUE: { en: "Route or scheduling issue", bn: "রুট বা সময়ের সমস্যার কারণে আসতে পারেননি" },
  OTHER: { en: "Other", bn: "অন্যান্য কারণ" },
};

const MEMBERSHIP_TIER_LABELS: Record<string, { en: string; bn: string }> = {
  BRONZE: { en: "Bronze", bn: "ব্রোঞ্জ" },
  SILVER: { en: "Silver", bn: "সিলভার" },
  GOLD: { en: "Gold", bn: "গোল্ড" },
  PLATINUM: { en: "Platinum", bn: "প্ল্যাটিনাম" },
};

const COMPLAINT_STATUS_LABELS: Record<string, { en: string; bn: string }> = {
  OPEN: { en: "Open", bn: "খোলা আছে" },
  IN_REVIEW: { en: "In review", bn: "তদন্ত চলছে" },
  RESOLVED: { en: "Resolved", bn: "সমাধান হয়েছে" },
  DISMISSED: { en: "Dismissed", bn: "বাতিল হয়েছে" },
};

function labelTier(level: string, locale: AppLocale): string {
  const key = level.toUpperCase();
  return MEMBERSHIP_TIER_LABELS[key]?.[locale] ?? level;
}

function labelComplaintStatus(status: string, locale: AppLocale): string {
  const key = status.toUpperCase();
  return COMPLAINT_STATUS_LABELS[key]?.[locale] ?? status;
}

export function renderRecyclingReminderText(
  averageIntervalDays: number,
  daysSinceLastPickup: number,
  locale: AppLocale,
): string {
  if (locale === "bn") {
    const avgBn = formatLocaleNumber(averageIntervalDays, "bn", 0);
    const sinceBn = formatLocaleNumber(daysSinceLastPickup, "bn", 0);
    return `আপনি সাধারণত প্রতি ${avgBn} দিন পর পর ভাঙারি বিক্রি করেন, শেষবার হয়েছে ${sinceBn} দিন আগে। নতুন পিকআপ ডাকবেন?`;
  }
  const dayWord = averageIntervalDays === 1 ? "day" : "days";
  return `You usually recycle every ${averageIntervalDays} ${dayWord}, and it has been ${daysSinceLastPickup}. Want to line up your next pickup now?`;
}

export type ServerNotificationTemplate =
  | { kind: "PICKUP_STATUS_EN_ROUTE"; orderCode: string }
  | { kind: "PICKUP_STATUS_ARRIVED"; orderCode: string; handoverCode: string }
  | { kind: "WEIGHTS_SUBMITTED"; orderCode: string }
  | { kind: "WEIGHT_DISPUTE_COLLECTOR"; orderCode: string; count: number; reason?: string | null; escalated: boolean }
  | { kind: "WEIGHT_REVIEW_OPENED"; orderCode: string }
  | { kind: "PICKUP_COMPLETED_CONFIRMED"; orderCode: string; amount: number; cashConfirmed: boolean }
  | { kind: "DIRECT_PICKUP_REQUEST"; orderCode: string; area?: string | null }
  | { kind: "NEARBY_PICKUP_REQUEST"; orderCode: string; area?: string | null }
  | { kind: "PREFERRED_COLLECTORS_FALLBACK"; orderCode: string }
  | { kind: "PICKUP_CANCELLED_EXPIRED"; orderCode: string }
  | { kind: "PICKUP_CANCELLED_BY_HOUSEHOLD"; orderCode: string }
  | { kind: "PICKUP_PAUSED_BY_COLLECTOR"; orderCode: string; reason: PickupStopReason; customReason?: string | null }
  | { kind: "NEW_OFFER_RECEIVED"; orderCode: string }
  | { kind: "OFFER_ACCEPTED"; orderCode: string }
  | { kind: "ADMIN_PICKUP_ASSIGNED"; recipient: "HOUSEHOLD" | "COLLECTOR"; orderCode: string }
  | { kind: "OFFER_NOT_SELECTED"; orderCode: string }
  | { kind: "PAYMENT_RECEIVED"; orderCode: string; amount: number }
  | { kind: "CASH_PAYMENT_CLAIM"; orderCode: string; amount: number }
  | { kind: "CASH_PAYMENT_CONFIRMED"; orderCode: string }
  | { kind: "CASH_PAYMENT_REJECTED"; orderCode: string }
  | { kind: "GREEN_POINTS_EARNED"; points: number }
  | { kind: "LOYALTY_BONUS_EARNED"; points: number; membershipLevel: string }
  | { kind: "MEMBERSHIP_TIER_UPGRADED"; membershipLevel: string }
  | { kind: "REFERRAL_REWARD_WELCOME" }
  | { kind: "REFERRAL_REWARD_REFERRER" }
  | { kind: "REFERRAL_MILESTONE_REACHED"; count: number }
  | { kind: "CASH_DISPUTE_RESOLVED_HOUSEHOLD"; orderCode: string; amount: number; action: "MARK_PAID" | "REOPEN"; note?: string | null }
  | { kind: "CASH_DISPUTE_RESOLVED_COLLECTOR"; orderCode: string; amount: number; action: "MARK_PAID" | "REOPEN"; note?: string | null }
  | { kind: "ADMIN_PICKUP_CANCELLED"; recipient: "HOUSEHOLD" | "COLLECTOR"; reason?: string | null }
  | { kind: "ADMIN_PICKUP_UNASSIGNED"; recipient: "HOUSEHOLD" | "COLLECTOR"; reason?: string | null }
  | { kind: "ADMIN_PICKUP_REOPENED"; reason?: string | null }
  | { kind: "COLLECTOR_VERIFICATION_REVIEWED"; approved: boolean; rejectionReason?: string | null }
  | { kind: "COLLECTOR_PROFILE_UPDATE_REVIEWED"; approved: boolean; rejectionReason?: string | null }
  | { kind: "ACCOUNT_REVIEWED"; role: "COLLECTOR" | "DEALER"; decision: "APPROVED" | "REJECTED" | "REVOKED"; reason?: string | null }
  | { kind: "ACCOUNT_CHANGES_IN_REVIEW"; role: "COLLECTOR" | "DEALER" }
  | { kind: "WORK_AREA_CHANGE_IN_REVIEW" }
  | { kind: "COMPLAINT_RECEIVED"; complaintCode: string; pickupCode: string }
  | { kind: "COMPLAINT_FILED_AGAINST"; complaintCode: string; pickupCode: string }
  | { kind: "COMPLAINT_REPLIED"; complaintCode: string }
  | { kind: "COMPLAINT_STATUS_UPDATED"; complaintCode: string; againstRecipient: boolean; status: string; notes?: string | null }
  | { kind: "SUPPORT_REPLY"; preview: string }
  | { kind: "ROUTE_COLLECTOR_ON_THE_WAY" }
  | { kind: "ROUTE_STOP_ASSIGNED"; stopNumber: number; totalStops: number }
  | { kind: "ROUTE_STOP_ADDED" }
  | { kind: "RELEASE_WORK_CANCELLED"; reasonKey: "CLOSED" | "SUSPENDED" }
  | { kind: "RELEASE_WORK_COLLECTOR_UNAVAILABLE" }
  | { kind: "EMAIL_VERIFICATION_REMINDER" }
  | { kind: "RECYCLING_REMINDER"; averageIntervalDays: number; daysSinceLastPickup: number }
  | { kind: "HANDOVER_CREATED"; totalWeightKg: number; collectorName: string }
  | { kind: "HANDOVER_ACCEPTED"; totalWeightKg: number }
  | { kind: "HANDOVER_REJECTED"; totalWeightKg: number; reason: string }
  | { kind: "SECURITY_NEW_DEVICE_LOGIN" }
  | { kind: "SECURITY_PHONE_CHANGED"; newPhone: string }
  | { kind: "SECURITY_PIN_CHANGED" }
  | { kind: "SECURITY_PASSWORD_CHANGED" };

export function renderNotificationText(
  template: ServerNotificationTemplate,
  locale: AppLocale,
): { title: string; message: string } {
  const bn = locale === "bn";

  switch (template.kind) {
    case "PICKUP_STATUS_EN_ROUTE": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      return bn
        ? { title: `কালেক্টর রাস্তায় আছেন (${code})`, message: `আপনার ${code} বিক্রির অনুরোধের জন্য কালেক্টর রওনা দিয়েছেন।` }
        : { title: `Collector on the way (${code})`, message: `Your collector is on the way for pickup ${code}.` };
    }
    case "PICKUP_STATUS_ARRIVED": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      const handover = bn ? toBanglaDigits(template.handoverCode) : template.handoverCode;
      return bn
        ? {
            title: `কালেক্টর পৌঁছেছেন (${code})`,
            message: `${code} অর্ডারের জন্য কালেক্টর আপনার বাসার সামনে পৌঁছেছেন। ওজন শুরু করতে তাঁকে ${handover} কোডটি দিন।`,
          }
        : {
            title: `Collector arrived (${code})`,
            message: `Your collector has arrived for pickup ${code}. Share code ${handover} to start weighing.`,
          };
    }
    case "WEIGHTS_SUBMITTED": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      return bn
        ? {
            title: `ওজন পাঠানো হয়েছে (${code})`,
            message: `কালেক্টর ${code} অর্ডারের ওজন ও দাঁড়িপাল্লার ছবি পাঠিয়েছেন। অনুগ্রহ করে মিলিয়ে নিন।`,
          }
        : {
            title: `Weights submitted (${code})`,
            message: `The collector submitted the exact weights for pickup ${code}. Please verify them.`,
          };
    }
    case "WEIGHT_DISPUTE_COLLECTOR": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      const countStr = formatLocaleNumber(template.count, locale, 0);
      const cleanReason = template.reason?.trim();
      if (bn) {
        return {
          title: template.escalated ? `ওজন নিয়ে অভিযোগ (${code})` : `ওজন বাতিল হয়েছে (${code})`,
          message: cleanReason
            ? template.escalated
              ? `বাসা থেকে ${code} অর্ডারের ওজন মেনে নেওয়া হয়নি (${countStr} বার): "${cleanReason}"। সার্কুভো সাপোর্টে জানানো হয়েছে।`
              : `বাসা থেকে ${code} অর্ডারের ওজন ঠিক মনে হয়নি: "${cleanReason}"। অনুগ্রহ করে সামনে আবার ওজন করুন।`
            : template.escalated
              ? `বাসা থেকে ${code} অর্ডারের ওজন মেনে নেওয়া হয়নি (${countStr} বার)। সার্কুভো সাপোর্টে জানানো হয়েছে।`
              : `বাসা থেকে ${code} অর্ডারের ওজন ঠিক মনে হয়নি। অনুগ্রহ করে সামনে আবার ওজন করুন।`,
        };
      }
      return {
        title: template.escalated ? `Weight dispute (${code})` : `Weights rejected (${code})`,
        message: cleanReason
          ? template.escalated
            ? `The household rejected the weights for ${code} (${countStr}x): "${cleanReason}". Circuvo support has been notified.`
            : `The household says the weights for ${code} are wrong: "${cleanReason}". Please weigh again in front of them.`
          : template.escalated
            ? `The household rejected the weights for ${code} (${countStr}x). Circuvo support has been notified.`
            : `The household rejected the submitted weights for ${code}. Please weigh again in front of them.`,
      };
    }
    case "WEIGHT_REVIEW_OPENED": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      return bn
        ? {
            title: `ওজন পর্যালোচনা শুরু হয়েছে (${code})`,
            message: `${code} অর্ডারের ওজন নিয়ে সমস্যার কথা সার্কুভো সাপোর্টে জানানো হয়েছে। সাপোর্ট টিম আপনার ও কালেক্টরের সাথে যোগাযোগ করবে।`,
          }
        : {
            title: `Weight review opened (${code})`,
            message: `We notified Circuvo support about the weight disagreement on ${code}. Support will contact you and the collector.`,
          };
    }
    case "PICKUP_COMPLETED_CONFIRMED": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      const amt = formatLocaleNumber(template.amount, locale, 2);
      if (bn) {
        return {
          title: template.cashConfirmed ? `পিকআপ শেষ ও নগদ নিশ্চিত (${code})` : `পিকআপ শেষ হয়েছে (${code})`,
          message: template.cashConfirmed
            ? `বাসা থেকে ${code} অর্ডারের ওজন ও ৳${amt} নগদ টাকা পাওয়া নিশ্চিত করা হয়েছে।`
            : `বাসা থেকে ${code} অর্ডারের ওজন নিশ্চিত করা হয়েছে। এবার ৳${amt} টাকা পরিশোধ করুন।`,
        };
      }
      return {
        title: template.cashConfirmed ? "Pickup completed and cash confirmed" : "Pickup completed",
        message: template.cashConfirmed
          ? `Household confirmed weights and ৳${amt} cash payment for pickup ${code}.`
          : `The household has verified the weights for pickup ${code}. Please proceed to payment.`,
      };
    }
    case "DIRECT_PICKUP_REQUEST": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      const areaLabel = template.area?.trim() || (bn ? "আপনার এলাকা" : "your service area");
      return bn
        ? {
            title: `সরাসরি পিকআপ অনুরোধ ${code}`,
            message: `${areaLabel} এলাকার একজন বিক্রেতা ${code} পিকআপের জন্য সরাসরি আপনাকে অনুরোধ করেছেন।`,
          }
        : {
            title: `Direct pickup request ${code}`,
            message: `A household requested you directly for pickup ${code} in ${areaLabel}.`,
          };
    }
    case "NEARBY_PICKUP_REQUEST": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      const areaLabel = template.area?.trim();
      return bn
        ? {
            title: `নতুন পিকআপ অনুরোধ ${code}`,
            message: areaLabel
              ? `আপনার এলাকার (${areaLabel}) একটি বাসা থেকে ${code} পিকআপের অনুরোধ এসেছে।`
              : `আপনার কাছাকাছি এলাকার একটি বাসা থেকে ${code} পিকআপের অনুরোধ এসেছে।`,
          }
        : {
            title: `New pickup request ${code}`,
            message: areaLabel
              ? `A household requested pickup ${code} in ${areaLabel}, within your service area.`
              : `A household requested pickup ${code} within your service area.`,
          };
    }
    case "PREFERRED_COLLECTORS_FALLBACK": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      return bn
        ? {
            title: `${code} অনুরোধ আশেপাশের কালেক্টরদের পাঠানো হয়েছে`,
            message: `আপনার পছন্দের কালেক্টররা ${code} নিতে পারেননি, তাই আশেপাশের সবাইকে অনুরোধটি পাঠানো হয়েছে।`,
          }
        : {
            title: `Request ${code} sent to nearby collectors`,
            message: `Your selected collectors were unavailable for ${code}, so we sent your request to verified collectors nearby.`,
          };
    }
    case "PICKUP_CANCELLED_EXPIRED": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      return bn
        ? {
            title: `পিকআপ ${code} বাতিল হয়েছে`,
            message: `নির্ধারিত তারিখ পার হয়ে যাওয়ায় বাসা থেকে ${code} পিকআপটি বাতিল করা হয়েছে।`,
          }
        : {
            title: `Pickup ${code} cancelled`,
            message: `The household cancelled pickup ${code} since the scheduled date passed.`,
          };
    }
    case "PICKUP_CANCELLED_BY_HOUSEHOLD": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      return bn
        ? {
            title: `পিকআপ ${code} বাতিল হয়েছে`,
            message: `বাসা থেকে ${code} অনুরোধটি বাতিল করা হয়েছে, তাই আপনার দেওয়া দাম এখন আর কার্যকর নেই।`,
          }
        : {
            title: `Pickup ${code} cancelled`,
            message: `The household cancelled pickup ${code}, so your offer is no longer active.`,
          };
    }
    case "PICKUP_PAUSED_BY_COLLECTOR": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      const baseLabel = STOP_REASON_LABELS[template.reason][locale];
      const reasonText =
        template.reason === "OTHER" && template.customReason?.trim()
          ? `${baseLabel}: ${template.customReason.trim()}`
          : baseLabel;
      return bn
        ? {
            title: `কালেক্টর ${code} পিকআপটি স্থগিত করেছেন`,
            message: `কালেক্টর জানিয়েছেন (${code}): "${reasonText}"। আপনি চ্যাটে কথা বলতে পারেন, বাতিল করতে পারেন বা সমস্যা জানাতে পারেন।`,
          }
        : {
            title: `Pickup ${code} paused by collector`,
            message: `Your collector reported for ${code}: "${reasonText}". You can message them in chat, cancel, or report an issue from your dashboard.`,
          };
    }
    case "NEW_OFFER_RECEIVED": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      return bn
        ? {
            title: `নতুন দাম এসেছে (${code})`,
            message: `আপনার ${code} অনুরোধে একজন কালেক্টর নতুন দাম জানিয়েছেন। হোম বা আমার বিক্রি থেকে দেখুন।`,
          }
        : {
            title: `New offer for ${code}`,
            message: `A collector submitted a new offer on pickup request ${code}.`,
          };
    }
    case "OFFER_ACCEPTED": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      return bn
        ? {
            title: `দাম গ্রহণ করা হয়েছে (${code})`,
            message: `${code} পিকআপের জন্য আপনার দাম বাসা থেকে মেনে নেওয়া হয়েছে। কাজটি আপনাকে দেওয়া হয়েছে।`,
          }
        : {
            title: `Offer accepted (${code})`,
            message: `Your offer for pickup request ${code} was accepted. You have been assigned this pickup.`,
          };
    }
    case "ADMIN_PICKUP_ASSIGNED": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      if (template.recipient === "COLLECTOR") {
        return bn
          ? {
              title: `সার্কুভো আপনাকে একটি পিকআপ দিয়েছে (${code})`,
              message: `ফোনে যে দাম ঠিক হয়েছে সেই দামে ${code} পিকআপটি আপনাকে দেওয়া হয়েছে। চলমান কাজ থেকে খুলুন।`,
            }
          : {
              title: `Circuvo assigned you a pickup (${code})`,
              message: `Pickup ${code} is yours at the rates agreed on the phone. Open it from your active jobs.`,
            };
      }
      return bn
        ? {
            title: `কালেক্টর ঠিক হয়েছে (${code})`,
            message: `সার্কুভো সাপোর্ট আপনার ${code} পিকআপের জন্য একজন যাচাই করা কালেক্টর ঠিক করে দিয়েছে।`,
          }
        : {
            title: `Collector arranged (${code})`,
            message: `Circuvo support arranged a verified collector for your pickup ${code}.`,
          };
    }
    case "OFFER_NOT_SELECTED": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      return bn
        ? {
            title: `দামটি নেওয়া হয়নি (${code})`,
            message: `${code} পিকআপের জন্য বাসা থেকে অন্য একজন কালেক্টরকে বেছে নেওয়া হয়েছে।`,
          }
        : {
            title: `Offer not selected (${code})`,
            message: `The household chose another collector for pickup request ${code}.`,
          };
    }
    case "PAYMENT_RECEIVED": {
      const code = template.orderCode ? formatOrderCodeForLocale(template.orderCode, locale) : "";
      const amt = formatLocaleNumber(template.amount, locale, 2);
      if (bn) {
        return {
          title: code ? `টাকা পেয়েছেন (${code})` : "টাকা পেয়েছেন",
          message: code ? `${code} পিকআপের জন্য ৳${amt} টাকা পরিশোধ হয়েছে।` : `৳${amt} টাকা পরিশোধ হয়েছে।`,
        };
      }
      return {
        title: code ? `Payment received (${code})` : "Payment received",
        message: `৳${amt}${code ? ` for pickup ${code}` : ""} has been paid.`,
      };
    }
    case "CASH_PAYMENT_CLAIM": {
      const code = template.orderCode ? formatOrderCodeForLocale(template.orderCode, locale) : "";
      const amt = formatLocaleNumber(template.amount, locale, 2);
      if (bn) {
        return {
          title: code ? `নগদ টাকা নিশ্চিত করুন (${code})` : "নগদ টাকা নিশ্চিত করুন",
          message: `কালেক্টর জানিয়েছেন তিনি আপনাকে${code ? ` ${code} পিকআপের জন্য` : ""} নগদ ৳${amt} দিয়েছেন। টাকা পেলে অ্যাপে হ্যাঁ চাপুন।`,
        };
      }
      return {
        title: code ? `Confirm cash payment (${code})` : "Confirm cash payment",
        message: `Your collector says they paid you ৳${amt} in cash${code ? ` for pickup ${code}` : ""}. Please confirm in Payments.`,
      };
    }
    case "CASH_PAYMENT_CONFIRMED": {
      const code = template.orderCode ? formatOrderCodeForLocale(template.orderCode, locale) : "";
      return bn
        ? {
            title: code ? `নগদ টাকা নিশ্চিত হয়েছে (${code})` : "নগদ টাকা নিশ্চিত হয়েছে",
            message: `${code ? `${code} পিকআপের ` : ""}নগদ টাকা পাওয়ার কথা বাসা থেকে নিশ্চিত করা হয়েছে।`,
          }
        : {
            title: code ? `Cash payment confirmed (${code})` : "Cash payment confirmed",
            message: `The household confirmed they received your cash payment${code ? ` for pickup ${code}` : ""}.`,
          };
    }
    case "CASH_PAYMENT_REJECTED": {
      const code = template.orderCode ? formatOrderCodeForLocale(template.orderCode, locale) : "";
      return bn
        ? {
            title: code ? `নগদ টাকা পাননি (${code})` : "নগদ টাকা পাননি",
            message: `বাসা থেকে জানিয়েছেন তাঁরা${code ? ` ${code} পিকআপের` : ""} নগদ টাকা পাননি। অনুগ্রহ করে আবার পরিশোধ করুন বা কথা বলুন।`,
          }
        : {
            title: code ? `Cash payment not received (${code})` : "Cash payment not received",
            message: `The household says they did not receive your cash payment${code ? ` for pickup ${code}` : ""}. Please pay again or contact them.`,
          };
    }
    case "GREEN_POINTS_EARNED": {
      const pts = formatLocaleNumber(template.points, locale, 0);
      return bn
        ? { title: "পয়েন্ট যোগ হয়েছে", message: `এই পিকআপ থেকে আপনি ${pts} পয়েন্ট পেয়েছেন!` }
        : { title: "Points earned", message: `You earned ${pts} Green Points for this pickup.` };
    }
    case "LOYALTY_BONUS_EARNED": {
      const pts = formatLocaleNumber(template.points, locale, 0);
      const tier = labelTier(template.membershipLevel, locale);
      return bn
        ? { title: "বোনাস পয়েন্ট পেয়েছেন", message: `${tier} সদস্য হিসেবে আপনি অতিরিক্ত ${pts} পয়েন্ট পেয়েছেন!` }
        : { title: "Loyalty bonus earned", message: `You earned an extra ${pts} Green Points as a ${tier} member.` };
    }
    case "MEMBERSHIP_TIER_UPGRADED": {
      const tier = labelTier(template.membershipLevel, locale);
      return bn
        ? { title: "নতুন মেম্বারশিপ স্তর", message: `অভিনন্দন! আপনার মেম্বারশিপ এখন ${tier} স্তরে উন্নীত হয়েছে।` }
        : { title: "Membership tier upgraded", message: `Congratulations! You reached the ${tier} membership tier.` };
    }
    case "REFERRAL_REWARD_WELCOME":
      return bn
        ? {
            title: "রেফারেল পুরস্কার",
            message: `স্বাগতম! রেফারেল কোডে যোগ দিয়ে প্রথম পিকআপ শেষ করায় আপনি ${formatLocaleNumber(50, "bn", 0)} পয়েন্ট পেয়েছেন।`,
          }
        : {
            title: "Referral reward",
            message: "Welcome! You earned 50 Green Points for joining with a referral and completing your first pickup.",
          };
    case "REFERRAL_REWARD_REFERRER":
      return bn
        ? {
            title: "রেফারেল পুরস্কার",
            message: `অভিনন্দন! আপনার আমন্ত্রিত প্রতিবেশী প্রথম পিকআপ শেষ করেছেন, তাই আপনি ${formatLocaleNumber(100, "bn", 0)} পয়েন্ট পেয়েছেন।`,
          }
        : {
            title: "Referral reward",
            message: "Your invited friend completed their first pickup. You earned 100 Green Points.",
          };
    case "REFERRAL_MILESTONE_REACHED": {
      const count = formatLocaleNumber(template.count, locale, 0);
      return bn
        ? { title: "রেফারেল মাইলফলক অর্জন", message: `অভিনন্দন! ${count} জন বন্ধুকে আমন্ত্রণ জানানোর মাইলফলক পূর্ণ হয়েছে।` }
        : { title: "Referral milestone reached", message: `You reached a new referral milestone (${count} friends).` };
    }
    case "CASH_DISPUTE_RESOLVED_HOUSEHOLD": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      const amt = formatLocaleNumber(template.amount, locale, 2);
      const note = template.note?.trim() ? (bn ? ` নোট: ${template.note.trim()}` : ` Note: ${template.note.trim()}`) : "";
      if (template.action === "MARK_PAID") {
        return bn
          ? { title: "টাকার অভিযোগ সমাধান হয়েছে", message: `${code} পিকআপের ৳${amt} পরিশোধ হয়েছে বলে সার্কুভো নিশ্চিত করেছে।${note}` }
          : { title: "Cash dispute resolved as paid", message: `Circuvo verified payment of ৳${amt} for pickup ${code}.${note}` };
      }
      return bn
        ? { title: "টাকা আবার চাওয়া হয়েছে", message: `${code} পিকআপের টাকার অভিযোগ দেখে কালেক্টরকে আবার টাকা দিতে বলা হয়েছে।${note}` }
        : { title: "Cash dispute reopened", message: `Circuvo reviewed the cash dispute for pickup ${code} and asked the collector to submit payment again.${note}` };
    }
    case "CASH_DISPUTE_RESOLVED_COLLECTOR": {
      const code = formatOrderCodeForLocale(template.orderCode, locale);
      const amt = formatLocaleNumber(template.amount, locale, 2);
      const note = template.note?.trim() ? (bn ? ` নোট: ${template.note.trim()}` : ` Note: ${template.note.trim()}`) : "";
      if (template.action === "MARK_PAID") {
        return bn
          ? { title: "টাকার অভিযোগ নিষ্পত্তি হয়েছে", message: `${code} পিকআপের ৳${amt} নগদ পরিশোধ হিসেবে নিশ্চিত করা হয়েছে।${note}` }
          : { title: "Cash dispute closed as paid", message: `Circuvo verified and completed the ৳${amt} cash payment for pickup ${code}.${note}` };
      }
      return bn
        ? { title: "টাকা আবার চালু হয়েছে", message: `${code} পিকআপের ৳${amt} পেমেন্ট আবার চালু হয়েছে। অনুগ্রহ করে এখনই পরিশোধ করুন।${note}` }
        : { title: "Payment reopened after dispute", message: `Circuvo reopened the ৳${amt} payment for pickup ${code}. Please complete payment now.${note}` };
    }
    case "ADMIN_PICKUP_CANCELLED": {
      const r = template.reason?.trim() ? (bn ? ` কারণ: ${template.reason.trim()}` : ` Reason: ${template.reason.trim()}`) : "";
      if (bn) {
        return {
          title: "সাপোর্ট পিকআপ বাতিল করেছে",
          message:
            template.recipient === "HOUSEHOLD"
              ? `সার্কুভো সাপোর্ট আপনার পিকআপ অনুরোধটি বাতিল করেছে।${r}`
              : `সার্কুভো সাপোর্ট একটি পিকআপ অনুরোধ বাতিল করেছে।${r}`,
        };
      }
      return {
        title: "Pickup cancelled by support",
        message:
          template.recipient === "HOUSEHOLD"
            ? `Your pickup request was cancelled by Circuvo support.${r}`
            : `A pickup request was cancelled by Circuvo support.${r}`,
      };
    }
    case "ADMIN_PICKUP_UNASSIGNED": {
      const r = template.reason?.trim() ? (bn ? ` কারণ: ${template.reason.trim()}` : ` Reason: ${template.reason.trim()}`) : "";
      if (bn) {
        return {
          title: template.recipient === "HOUSEHOLD" ? "নতুন কালেক্টরের জন্য খোলা হয়েছে" : "পিকআপ থেকে সরানো হয়েছে",
          message:
            template.recipient === "HOUSEHOLD"
              ? `সার্কুভো সাপোর্ট আগের কালেক্টরকে সরিয়ে দিয়েছে যাতে অন্য কালেক্টররা দাম দিতে পারেন।${r}`
              : `সার্কুভো সাপোর্ট আপনাকে এই পিকআপ থেকে সরিয়ে দিয়েছে।${r}`,
        };
      }
      return {
        title: template.recipient === "HOUSEHOLD" ? "Pickup reopened for collectors" : "Unassigned from pickup",
        message:
          template.recipient === "HOUSEHOLD"
            ? `Circuvo support unassigned the previous collector so other verified collectors can send offers.${r}`
            : `Circuvo support removed you from this pickup.${r}`,
      };
    }
    case "ADMIN_PICKUP_REOPENED": {
      const r = template.reason?.trim() ? (bn ? ` কারণ: ${template.reason.trim()}` : ` Reason: ${template.reason.trim()}`) : "";
      return bn
        ? {
            title: "পিকআপ আবার খোলা হয়েছে",
            message: `সার্কুভো সাপোর্ট আপনার পিকআপ অনুরোধটি আবার খুলে দিয়েছে যাতে কালেক্টররা দাম দিতে পারেন।${r}`,
          }
        : {
            title: "Pickup reopened",
            message: `Circuvo support reopened your pickup request so verified collectors can send offers.${r}`,
          };
    }
    case "COLLECTOR_VERIFICATION_REVIEWED": {
      const reasonSuffix = template.rejectionReason?.trim()
        ? bn
          ? ` কারণ: ${template.rejectionReason.trim()}`
          : ` Reason: ${template.rejectionReason.trim()}`
        : bn
          ? " আপনার কাগজপত্র দেখে আবার জমা দিন।"
          : " Please review your submitted documents and try again.";
      if (template.approved) {
        return bn
          ? { title: "কালেক্টর অ্যাকাউন্ট যাচাই হয়েছে", message: "অভিনন্দন! আপনার অ্যাকাউন্ট যাচাই সম্পন্ন হয়েছে। এখন পিকআপে দাম দিতে পারবেন।" }
          : { title: "Collector account verified", message: "You are verified! You can now view and bid on open pickup requests." };
      }
      return bn
        ? { title: "কালেক্টর যাচাই বাতিল হয়েছে", message: `আপনার কালেক্টর যাচাই আবেদন বাতিল হয়েছে।${reasonSuffix}` }
        : { title: "Collector verification rejected", message: `Your collector verification was rejected.${reasonSuffix}` };
    }
    case "ACCOUNT_REVIEWED": {
      const collector = template.role === "COLLECTOR";
      const reason = template.reason?.trim();
      const why = reason ? (bn ? ` কারণ: ${reason}` : ` Reason: ${reason}`) : "";
      if (template.decision === "APPROVED") {
        return bn
          ? collector
            ? { title: "আপনার কালেক্টর অ্যাকাউন্ট অনুমোদিত হয়েছে", message: "আপনার অ্যাকাউন্ট এখন চালু। খোলা পিকআপ দেখতে ও দাম পাঠাতে পারবেন।" }
            : { title: "আপনার ডিলার অ্যাকাউন্ট অনুমোদিত হয়েছে", message: "আপনার ব্যবসা এখন চালু। কালেক্টররা আপনাকে দেখতে পাবেন, আপনি মাল কিনতে পারবেন।" }
          : collector
            ? { title: "Your collector account is approved", message: "Your account is now active. You can see open pickups and send offers." }
            : { title: "Your dealer account is approved", message: "Your business is now active. Collectors can see you and you can buy scrap." };
      }
      if (template.decision === "REVOKED") {
        return bn
          ? {
              title: collector ? "আপনার কালেক্টর অনুমোদন তুলে নেওয়া হয়েছে" : "আপনার ডিলার অনুমোদন তুলে নেওয়া হয়েছে",
              message: `আপনার অ্যাকাউন্ট এখন বন্ধ।${why} প্রোফাইলের তথ্য ঠিক করে আবার জমা দিন, অ্যাডমিন অনুমোদন দিলে আবার চালু হবে।`,
            }
          : {
              title: collector ? "Your collector approval was withdrawn" : "Your dealer approval was withdrawn",
              message: `Your account is locked.${why} Update your profile and submit it again. It unlocks once an admin approves it.`,
            };
      }
      return bn
        ? {
            title: collector ? "আপনার কালেক্টর আবেদন অনুমোদিত হয়নি" : "আপনার ডিলার আবেদন অনুমোদিত হয়নি",
            message: `আপনার আবেদন এখন অনুমোদন করা যায়নি।${why} প্রোফাইলের তথ্য ঠিক করে আবার জমা দিন।`,
          }
        : {
            title: collector ? "Your collector application wasn't approved" : "Your dealer application wasn't approved",
            message: `We couldn't approve your application yet.${why} Update your profile and submit it again.`,
          };
    }
    case "ACCOUNT_CHANGES_IN_REVIEW": {
      return bn
        ? { title: "আপনার পরিবর্তন যাচাই হচ্ছে", message: "গুরুত্বপূর্ণ তথ্য বদলেছেন, তাই অ্যাডমিন যাচাই না করা পর্যন্ত অ্যাকাউন্ট সাময়িক বন্ধ থাকবে। অনুমোদন হলে জানিয়ে দেব।" }
        : { title: "Your changes are being reviewed", message: "You changed important details, so your account is paused until an admin checks them. We'll let you know once it's approved." };
    }
    case "WORK_AREA_CHANGE_IN_REVIEW": {
      return bn
        ? { title: "নতুন কাজের এলাকা যাচাই হচ্ছে", message: "অ্যাডমিন অনুমোদন না দেওয়া পর্যন্ত আপনি আগের এলাকাতেই কাজ চালিয়ে যেতে পারবেন। অনুমোদন হলে জানিয়ে দেব।" }
        : { title: "Your new work area is being checked", message: "You can keep working in your current area until an admin approves it. We'll let you know once it's done." };
    }
    case "COLLECTOR_PROFILE_UPDATE_REVIEWED": {
      if (template.approved) {
        return bn
          ? { title: "প্রোফাইল পরিবর্তন অনুমোদিত", message: "আপনার পরিবর্তন অনুমোদন হয়েছে এবং এখন থেকে কার্যকর।" }
          : { title: "Profile update approved", message: "Your changes are approved and now in effect." };
      }
      const reasonSuffix = template.rejectionReason?.trim()
        ? bn
          ? ` কারণ: ${template.rejectionReason.trim()}`
          : ` Reason: ${template.rejectionReason.trim()}`
        : "";
      return bn
        ? { title: "প্রোফাইল পরিবর্তন বাতিল হয়েছে", message: `আপনার প্রোফাইল পরিবর্তনের অনুরোধ বাতিল হয়েছে।${reasonSuffix} আগের তথ্যই থাকছে।`.trim() }
        : { title: "Profile update rejected", message: `Your requested profile update was rejected.${reasonSuffix} Your earlier details stay in place.` };
    }
    case "COMPLAINT_RECEIVED": {
      const cc = formatOrderCodeForLocale(template.complaintCode, locale);
      const pc = formatOrderCodeForLocale(template.pickupCode, locale);
      return bn
        ? {
            title: `সমস্যাটি জমা হয়েছে (${cc})`,
            message: `${pc} পিকআপ নিয়ে আপনার অভিযোগ (${cc}) আমরা পেয়েছি। সার্কুভো সাপোর্ট দ্রুত দেখবে।`,
          }
        : {
            title: `Complaint ${cc} received`,
            message: `We received your complaint (${cc}) for pickup ${pc}. Circuvo support will review it soon.`,
          };
    }
    case "COMPLAINT_FILED_AGAINST": {
      const cc = formatOrderCodeForLocale(template.complaintCode, locale);
      const pc = formatOrderCodeForLocale(template.pickupCode, locale);
      return bn
        ? {
            title: `পিকআপ নিয়ে অভিযোগ (${cc})`,
            message: `${pc} পিকআপ বিষয়ে একটি অভিযোগ (${cc}) করা হয়েছে। অভিযোগ অংশ থেকে উত্তর দিন।`,
          }
        : {
            title: `Complaint ${cc} filed about pickup`,
            message: `A complaint (${cc}) was filed regarding pickup ${pc}. Open Complaints to review it and respond.`,
          };
    }
    case "COMPLAINT_REPLIED": {
      const cc = formatOrderCodeForLocale(template.complaintCode, locale);
      return bn
        ? {
            title: `অভিযোগে উত্তর এসেছে (${cc})`,
            message: `অন্য পক্ষ আপনার ${cc} অভিযোগে উত্তর দিয়েছেন। সাপোর্ট দুই দিক দেখে সিদ্ধান্ত দেবে।`,
          }
        : {
            title: `Response added to complaint ${cc}`,
            message: `The other party submitted a response to complaint ${cc}. Support will review both sides.`,
          };
    }
    case "COMPLAINT_STATUS_UPDATED": {
      const cc = formatOrderCodeForLocale(template.complaintCode, locale);
      const st = labelComplaintStatus(template.status, locale);
      const note = template.notes?.trim() ? (bn ? ` নোট: ${template.notes.trim()}` : ` Notes: ${template.notes.trim()}`) : "";
      if (bn) {
        return {
          title: `অভিযোগ ${cc} আপডেট হয়েছে`,
          message: template.againstRecipient
            ? `আপনার বিরুদ্ধে করা অভিযোগ (${cc})-এর অবস্থা এখন "${st}"।${note}`
            : `আপনার অভিযোগ (${cc})-এর অবস্থা এখন "${st}"।${note}`,
        };
      }
      return {
        title: `Complaint ${cc} ${template.againstRecipient ? "against you " : ""}updated`,
        message: `${template.againstRecipient ? `A complaint filed against you (${cc})` : `Your complaint (${cc})`} status is now ${st}.${note}`,
      };
    }
    case "SUPPORT_REPLY":
      return bn
        ? { title: "সার্কুভো সাপোর্টের উত্তর", message: template.preview }
        : { title: "Circuvo support reply", message: template.preview };
    case "ROUTE_COLLECTOR_ON_THE_WAY":
      return bn
        ? { title: "কালেক্টর রওনা হয়েছেন", message: "আপনার কালেক্টর আজকের রুট শুরু করেছেন এবং আপনার বাসার দিকে আসছেন।" }
        : { title: "Collector on the way", message: "Your collector has started their route and is on the way to you." };
    case "ROUTE_STOP_ASSIGNED": {
      const num = formatLocaleNumber(template.stopNumber, locale, 0);
      const total = formatLocaleNumber(template.totalStops, locale, 0);
      return bn
        ? { title: "কালেক্টরের আজকের রুটে আছেন", message: `কালেক্টর রুট শুরু করেছেন। আজকের তালিকায় আপনি ${num}/${total} নম্বর স্টপে আছেন।` }
        : { title: "You are on your collector's route", message: `Your collector started their route today. You are stop ${num} of ${total}.` };
    }
    case "ROUTE_STOP_ADDED":
      return bn
        ? { title: "কালেক্টরের আজকের রুটে যুক্ত হয়েছে", message: "আপনার পিকআপটি কালেক্টরের আজকের রুটে যোগ করা হয়েছে।" }
        : { title: "Added to collector's route", message: "You have been added to your collector's route today." };
    case "RELEASE_WORK_CANCELLED":
      if (bn) {
        return {
          title: "পিকআপ বাতিল হয়েছে",
          message:
            template.reasonKey === "SUSPENDED"
              ? "বিক্রেতার অ্যাকাউন্ট স্থগিত হওয়ায় এই পিকআপটি বাতিল হয়েছে।"
              : "বিক্রেতা অ্যাকাউন্ট বন্ধ করায় এই পিকআপটি বাতিল হয়েছে।",
        };
      }
      return {
        title: "Pickup cancelled",
        message:
          template.reasonKey === "SUSPENDED"
            ? "The household account was suspended, so this pickup was cancelled."
            : "The household closed their account, so this pickup was cancelled.",
      };
    case "RELEASE_WORK_COLLECTOR_UNAVAILABLE":
      return bn
        ? {
            title: "কালেক্টর এখন আর পাচ্ছেন না",
            message: "আগের কালেক্টর আর কাজ করছেন না। আপনার অনুরোধটি অন্য কালেক্টরদের জন্য আবার খোলা হয়েছে।",
          }
        : {
            title: "Collector unavailable",
            message: "Your collector is no longer available. Your request is open again for other collectors.",
          };
    case "EMAIL_VERIFICATION_REMINDER":
      return bn
        ? {
            title: "ইমেইল যাচাই করুন",
            message: "আপনার সার্কুভো অ্যাকাউন্ট নিরাপদ রাখতে অনুগ্রহ করে ইমেইল ঠিকানা যাচাই করুন।",
          }
        : {
            title: "Verify your email",
            message: "Please verify your email address to keep your Circuvo account secure.",
          };
    case "RECYCLING_REMINDER":
      return {
        title: bn ? "পরবর্তী ভাঙারি বিক্রির সময় হয়েছে?" : "Time to schedule your next pickup?",
        message: renderRecyclingReminderText(template.averageIntervalDays, template.daysSinceLastPickup, locale),
      };
    case "HANDOVER_CREATED": {
      const kg = formatLocaleNumber(template.totalWeightKg, locale, 2);
      return bn
        ? {
            title: "নতুন হ্যান্ডওভার অনুরোধ",
            message: `কালেক্টর ${template.collectorName} ${kg} কেজি মালামাল জমা দেওয়ার নতুন অনুরোধ করেছেন।`,
          }
        : {
            title: "New handover request",
            message: `A new handover request of ${kg}kg has been submitted by ${template.collectorName}.`,
          };
    }
    case "HANDOVER_ACCEPTED": {
      const kg = formatLocaleNumber(template.totalWeightKg, locale, 2);
      return bn
        ? { title: "হ্যান্ডওভার গৃহীত হয়েছে", message: `আপনার ${kg} কেজি মালামালের হ্যান্ডওভার অনুরোধ গৃহীত হয়েছে।` }
        : { title: "Handover accepted", message: `Your handover request of ${kg}kg was accepted by the government.` };
    }
    case "HANDOVER_REJECTED": {
      const kg = formatLocaleNumber(template.totalWeightKg, locale, 2);
      return bn
        ? { title: "হ্যান্ডওভার বাতিল হয়েছে", message: `আপনার ${kg} কেজির হ্যান্ডওভার অনুরোধ বাতিল হয়েছে। কারণ: ${template.reason}` }
        : { title: "Handover rejected", message: `Your handover request of ${kg}kg was rejected. Reason: ${template.reason}` };
    }
    case "SECURITY_NEW_DEVICE_LOGIN":
      return bn
        ? {
            title: "নতুন ফোন থেকে লগইন হয়েছে",
            message: "আপনার সার্কুভো অ্যাকাউন্টে নতুন ফোন বা ব্রাউজার থেকে লগইন হয়েছে। এটি আপনি না হলে প্রোফাইল থেকে পিন বা পাসওয়ার্ড বদলে নিন।",
          }
        : {
            title: "New device sign-in",
            message: "Your Circuvo account was just signed in from a new phone or browser. If this was not you, change your PIN or password from your profile.",
          };
    case "SECURITY_PHONE_CHANGED": {
      const phone = bn ? toBanglaDigits(template.newPhone) : template.newPhone;
      return bn
        ? {
            title: "ফোন নম্বর পরিবর্তন হয়েছে",
            message: `আপনার সার্কুভো অ্যাকাউন্টের ফোন নম্বর বদলে ${phone} করা হয়েছে। এটি আপনি না করলে এখনই সাপোর্টে যোগাযোগ করুন।`,
          }
        : {
            title: "Phone number changed",
            message: `Your Circuvo account phone number was changed to ${phone}. If you did not do this, contact Circuvo support immediately.`,
          };
    }
    case "SECURITY_PIN_CHANGED":
      return bn
        ? {
            title: "পিন নম্বর পরিবর্তন হয়েছে",
            message: "আপনার সার্কুভো অ্যাকাউন্টের ৪ সংখ্যার পিন পরিবর্তন করা হয়েছে। অন্য ডিভাইস থেকে লগআউট করা হয়েছে।",
          }
        : {
            title: "4-digit PIN updated",
            message: "Your Circuvo 4-digit PIN was updated. Other signed-in devices have been signed out.",
          };
    case "SECURITY_PASSWORD_CHANGED":
      return bn
        ? {
            title: "পাসওয়ার্ড পরিবর্তন হয়েছে",
            message: "আপনার সার্কুভো অ্যাকাউন্টের পাসওয়ার্ড পরিবর্তন করা হয়েছে। অন্য ডিভাইস থেকে লগআউট করা হয়েছে।",
          }
        : {
            title: "Password updated",
            message: "Your Circuvo account password was updated. Other signed-in devices have been signed out.",
          };
  }
}

export function renderEmailVerificationContent(
  fullName: string,
  code: string,
  locale: AppLocale,
): {
  subject: string;
  greeting: string;
  intro: string;
  expiry: string;
  footer: string;
  signoff: string;
} {
  const firstName = fullName.trim().split(" ")[0] || (locale === "bn" ? "বন্ধু" : "there");
  if (locale === "bn") {
    const bnCode = toBanglaDigits(code);
    return {
      subject: `আপনার সার্কুভো যাচাই কোড: ${bnCode}`,
      greeting: `সালাম/আদাব ${firstName},`,
      intro: "আপনার সার্কুভো অ্যাকাউন্টের ইমেইল যাচাই করতে নিচের কোডটি ব্যবহার করুন:",
      expiry: `এই কোডটি ${toBanglaDigits("30")} মিনিট পর্যন্ত কাজ করবে। আপনি অ্যাকাউন্ট না খুলে থাকলে ইমেইলটি এড়িয়ে যান।`,
      footer: "সার্কুভো: আপনার ইমেইল ঠিকানা যাচাইয়ের জন্য পাঠানো বার্তা।",
      signoff: "সার্কুভো টিম",
    };
  }
  return {
    subject: `Your Circuvo verification code is ${code}`,
    greeting: `Hi ${firstName},`,
    intro: "Use the code below to verify your email address for your Circuvo account.",
    expiry: "This code expires in 30 minutes. If you did not create a Circuvo account, you can safely ignore this email.",
    footer: "Circuvo: one-time transactional verification message.",
    signoff: "The Circuvo Team",
  };
}

export function renderPasswordResetEmailContent(
  fullName: string,
  code: string,
  locale: AppLocale,
): {
  subject: string;
  greeting: string;
  intro: string;
  expiry: string;
  footer: string;
  signoff: string;
} {
  const firstName = fullName.trim().split(" ")[0] || (locale === "bn" ? "বন্ধু" : "there");
  if (locale === "bn") {
    const bnCode = toBanglaDigits(code);
    return {
      subject: `সার্কুভো পাসওয়ার্ড রিসেট কোড: ${bnCode}`,
      greeting: `সালাম/আদাব ${firstName},`,
      intro: "আপনার সার্কুভো পাসওয়ার্ড বদলানোর জন্য নিচের কোডটি ব্যবহার করুন:",
      expiry: `এই কোডটি ${toBanglaDigits("15")} মিনিট পর্যন্ত কাজ করবে। আপনি অনুরোধ না করে থাকলে ইমেইলটি এড়িয়ে যান, আপনার পাসওয়ার্ড বদলাবে না।`,
      footer: "সার্কুভো: পাসওয়ার্ড বদলানোর জন্য পাঠানো নিরাপত্তামূলক কোড।",
      signoff: "সার্কুভো টিম",
    };
  }
  return {
    subject: `Your Circuvo password reset code is ${code}`,
    greeting: `Hi ${firstName},`,
    intro: "We received a request to reset your Circuvo password. Use the code below to choose a new one.",
    expiry: "This code expires in 15 minutes. If you did not request a password reset, you can safely ignore this email and your password will not be changed.",
    footer: "Circuvo: one-time password reset message.",
    signoff: "The Circuvo Team",
  };
}

export function renderAccountStatusEmailCopy(
  fullName: string,
  action: "BAN" | "UNBAN",
  role: "USER" | "COLLECTOR" | "DEALER",
  locale: AppLocale,
  reason?: string,
): {
  title: string;
  message: string;
  greeting: string;
  ctaLabel: string;
  footer: string;
  signoff: string;
} {
  const firstName = fullName.trim().split(" ")[0] || (locale === "bn" ? "বন্ধু" : "there");
  const cleanReason = reason?.trim();
  if (locale === "bn") {
    const reasonNote = cleanReason ? ` কারণ: ${cleanReason}` : "";
    const title =
      action === "BAN"
        ? role === "COLLECTOR"
          ? "আপনার কালেক্টর অ্যাকাউন্ট স্থগিত হয়েছে"
          : role === "DEALER"
            ? "আপনার ডিলার অ্যাকাউন্ট স্থগিত হয়েছে"
            : "আপনার সার্কুভো অ্যাকাউন্ট স্থগিত হয়েছে"
        : "আপনার সার্কুভো অ্যাকাউন্ট আবার চালু হয়েছে";
    const message =
      action === "BAN"
        ? `নীতিমালা ভঙ্গের কারণে আপনার অ্যাকাউন্টটি স্থগিত করা হয়েছে।${reasonNote} ভুল হলে সার্কুভো সাপোর্টে যোগাযোগ করুন।`
        : "আপনার সার্কুভো অ্যাকাউন্টটি আবার চালু করা হয়েছে। এখন আবার লগইন করে ব্যবহার করতে পারবেন।";
    return {
      title,
      message,
      greeting: `সালাম/আদাব ${firstName},`,
      ctaLabel: "সার্কুভো খুলুন",
      footer: "এটি আপনার সার্কুভো অ্যাকাউন্ট সংক্রান্ত স্বয়ংক্রিয় বার্তা।",
      signoff: "সার্কুভো টিম",
    };
  }

  const reasonNote = cleanReason ? ` Reason: ${cleanReason}` : "";
  const title =
    action === "BAN"
      ? role === "COLLECTOR"
        ? "Your Circuvo collector account has been suspended"
        : role === "DEALER"
          ? "Your Circuvo dealer account has been suspended"
          : "Your Circuvo account has been suspended"
      : "Your Circuvo account has been reinstated";
  const message =
    action === "BAN"
      ? `Your Circuvo account has been suspended due to a policy violation.${reasonNote} If you believe this was a mistake, please contact Circuvo support.`
      : "Your Circuvo account has been reinstated. You can now sign in and continue using Circuvo.";
  return {
    title,
    message,
    greeting: `Hi ${firstName},`,
    ctaLabel: "Open Circuvo",
    footer: "This is an automated message regarding your Circuvo account.",
    signoff: "The Circuvo Team",
  };
}

