import type { CollectorListing } from "../collectors";
import type { Complaint } from "../complaints";
import type { Handover, StockLine } from "../handovers";
import type { ChatMessage } from "../messages";
import type { AppNotification } from "../notifications";
import type { PaymentRecord } from "../payments";
import type { ReferralDashboard } from "../referrals";
import type { ActiveRoute } from "../routes";
import type { WasteAnalysisReport } from "../wasteAnalysis";
import type { PickupItem, PickupOffer, PickupSummary, WasteCategory } from "../pickups";
import type { PointsTransaction, RewardsBalance } from "../rewards";
import type { AuthUser } from "../types";
import type { UserProfile } from "../users";

/**
 * Seed data for the dev-only mock API (EXPO_PUBLIC_MOCK_API=1). Dates are relative
 * to app start so "today" always has something on it.
 */

const DAY = 86_400_000;
const now = Date.now();
const iso = (offsetDays: number, hour = 12) => {
  const date = new Date(now + offsetDays * DAY);
  date.setUTCHours(hour - 6, 0, 0, 0); // hour in Dhaka time
  return date.toISOString();
};

export const DEMO_PASSWORD_HINT = "any password";

export const HOUSEHOLD_ID = "mock-household";
export const COLLECTOR_ID = "mock-collector";

const baseUser = {
  isEmailVerified: true,
  hasPassword: true,
  avatarUrl: null,
  membershipBadge: "",
  createdAt: iso(-120),
} satisfies Partial<AuthUser>;

export const users: Record<string, AuthUser> = {
  [HOUSEHOLD_ID]: {
    ...baseUser,
    id: HOUSEHOLD_ID,
    email: "household@demo.test",
    phone: "01711000000",
    fullName: "Nusrat Jahan",
    role: "USER",
    accountType: "HOUSEHOLD",
    membershipLevel: "SILVER",
    totalGreenPoints: 940,
  },
  [COLLECTOR_ID]: {
    ...baseUser,
    id: COLLECTOR_ID,
    email: "collector@demo.test",
    phone: "01811000000",
    fullName: "Rahim Uddin",
    role: "COLLECTOR",
    accountType: null,
    membershipLevel: "BRONZE",
    totalGreenPoints: 0,
  },
};

export const profiles: Record<string, UserProfile> = {
  [HOUSEHOLD_ID]: {
    id: HOUSEHOLD_ID,
    email: users[HOUSEHOLD_ID].email,
    phone: users[HOUSEHOLD_ID].phone,
    fullName: users[HOUSEHOLD_ID].fullName,
    role: "USER",
    accountType: "HOUSEHOLD",
    formattedAddress: "House 12, Road 5, Dhanmondi, Dhaka 1205",
    latitude: 23.7461,
    longitude: 90.3742,
    placeId: "mock-place-dhanmondi",
    avatarUrl: null,
    collectorProfile: null,
  },
  [COLLECTOR_ID]: {
    id: COLLECTOR_ID,
    email: users[COLLECTOR_ID].email,
    phone: users[COLLECTOR_ID].phone,
    fullName: users[COLLECTOR_ID].fullName,
    role: "COLLECTOR",
    accountType: null,
    formattedAddress: null,
    latitude: null,
    longitude: null,
    placeId: null,
    avatarUrl: null,
    collectorProfile: {
      vehicleType: "MOTORCYCLE_VAN",
      vehicleNumber: "DHAKA-METRO-HA-12-3456",
      serviceArea: "Dhanmondi, Mohammadpur",
      verificationStatus: "APPROVED",
      verificationRejectionReason: null,
      averageRating: 4.7,
      totalRatings: 38,
    },
  },
};

let itemSeq = 0;
const items = (...entries: [WasteCategory, number?][]): PickupItem[] =>
  entries.map(([category, kg]) => ({
    id: `item-${++itemSeq}`,
    category,
    ...(kg ? { quantity: kg, quantityUnit: "kg" } : {}),
    exactWeightKg: null,
  }));

const household = { fullName: users[HOUSEHOLD_ID].fullName, phone: users[HOUSEHOLD_ID].phone, avatarUrl: null };
const collector = {
  fullName: users[COLLECTOR_ID].fullName,
  avatarUrl: null,
  phone: users[COLLECTOR_ID].phone,
  email: users[COLLECTOR_ID].email,
  vehicleType: "MOTORCYCLE_VAN" as const,
};

function pickup(overrides: Partial<PickupSummary> & Pick<PickupSummary, "id" | "items" | "status">): PickupSummary {
  return {
    requesterId: HOUSEHOLD_ID,
    assignedCollectorId: null,
    pickupDate: iso(0),
    placeId: "mock-place-dhanmondi",
    pickupFormattedAddress: profiles[HOUSEHOLD_ID].formattedAddress!,
    latitude: 23.7461,
    longitude: 90.3742,
    serviceArea: "Dhanmondi",
    photoUrls: [],
    wasteDescription: null,
    bidAmountsPerKg: null,
    hasSubmittedOffer: false,
    hasRating: false,
    estimatedMinKg: null,
    estimatedMaxKg: null,
    createdAt: iso(-1, 9),
    updatedAt: iso(-1, 9),
    requester: household,
    collector: null,
    ...overrides,
  };
}

export const pickups: PickupSummary[] = [
  pickup({
    id: "pk-pending",
    status: "PENDING",
    items: items(["PLASTIC", 6], ["PAPER", 10]),
    pickupDate: iso(1),
    wasteDescription: "Sorted into two sacks by the gate.",
  }),
  pickup({
    id: "pk-assigned",
    status: "ASSIGNED",
    assignedCollectorId: COLLECTOR_ID,
    collector,
    items: items(["METAL", 4], ["ELECTRONIC"]),
    pickupDate: iso(0),
    estimatedMinKg: 4,
    estimatedMaxKg: 6,
    wasteDescription: "Old fan and some cans. Call before coming up — 3rd floor.",
  }),
  pickup({
    id: "pk-done",
    status: "COMPLETED",
    assignedCollectorId: COLLECTOR_ID,
    collector,
    items: items(["PAPER"], ["GLASS"]).map((item, i) => ({ ...item, exactWeightKg: i === 0 ? 12.4 : 3.1 })),
    pickupDate: iso(-9),
    createdAt: iso(-11),
    updatedAt: iso(-9, 15),
    bidAmountsPerKg: { PAPER: 11, GLASS: 4 },
    hasPayment: true,
  }),
  // Weighed and confirmed, but the collector has not paid yet.
  pickup({
    id: "pk-unpaid",
    status: "COMPLETED",
    assignedCollectorId: COLLECTOR_ID,
    collector,
    items: items(["PLASTIC"], ["METAL"]).map((item, i) => ({ ...item, exactWeightKg: i === 0 ? 7.5 : 3.2 })),
    pickupDate: iso(-2),
    createdAt: iso(-4),
    updatedAt: iso(-2, 16),
    bidAmountsPerKg: { PLASTIC: 18, METAL: 42 },
    hasPayment: false,
  }),
  pickup({
    id: "pk-cancelled",
    status: "CANCELLED",
    items: items(["ORGANIC"]),
    pickupDate: iso(-20),
    createdAt: iso(-21),
    updatedAt: iso(-20),
  }),
  // Another household's request, visible on the collector's open-jobs board.
  pickup({
    id: "pk-open",
    requesterId: "mock-other-household",
    requester: { fullName: "Farhana Akter", phone: "01911000000", avatarUrl: null },
    status: "PENDING",
    items: items(["PLASTIC", 3], ["METAL", 8], ["PAPER", 5]),
    pickupDate: iso(2),
    pickupFormattedAddress: "Ring Road, Shyamoli, Dhaka 1207",
    latitude: 23.7745,
    longitude: 90.3657,
  }),
];

export const offers: (PickupOffer & { collectorId: string })[] = [
  {
    id: "of-1",
    pickupRequestId: "pk-pending",
    collectorId: COLLECTOR_ID,
    bidAmount: 214,
    bidAmountsPerKg: { PLASTIC: 18, PAPER: 10.6 },
    message: "Can come in the morning before 11.",
    status: "PENDING",
    createdAt: iso(0, 8),
    collector: { id: COLLECTOR_ID, fullName: collector.fullName, vehicleType: "MOTORCYCLE_VAN", avatarUrl: null },
  },
  {
    id: "of-2",
    pickupRequestId: "pk-pending",
    collectorId: "mock-collector-2",
    bidAmount: 190,
    bidAmountsPerKg: { PLASTIC: 15, PAPER: 10 },
    message: null,
    status: "PENDING",
    createdAt: iso(0, 9),
    collector: { id: "mock-collector-2", fullName: "Kamal Hossain", vehicleType: "BICYCLE_VAN", avatarUrl: null },
  },
];

export const rewardsBalance: RewardsBalance = {
  greenPointsBalance: 640,
  totalGreenPoints: 940,
  membershipLevel: "SILVER",
  membershipBadge: "",
  nextDiscountEligibleDate: null,
  discountCouponClaimed: false,
  nextGiftEligibleDate: null,
  giftClaimed: false,
};

export const pointsHistory: PointsTransaction[] = [
  { id: "tx-1", pickupRequestId: "pk-done", points: 155, category: "PICKUP", type: "EARNED", description: "Pickup completed — 15.5 kg recycled", createdAt: iso(-9, 15) },
  { id: "tx-2", pickupRequestId: null, points: 300, category: "OTHER", type: "REDEEMED", description: "Discount coupon claimed", createdAt: iso(-30) },
  { id: "tx-3", pickupRequestId: null, points: 100, category: "REFERRAL", type: "EARNED", description: "Referral bonus — Sadia joined", createdAt: iso(-45) },
  { id: "tx-4", pickupRequestId: null, points: 50, category: "BONUS", type: "EARNED", description: "Welcome bonus", createdAt: iso(-120) },
];

export const notifications: (AppNotification & { userId: string })[] = [
  {
    id: "nt-1",
    userId: HOUSEHOLD_ID,
    type: "OFFER_RECEIVED",
    title: "New offer received",
    message: "Kamal Hossain offered ৳190 for your plastic and paper.",
    isRead: false,
    relatedPickupRequestId: "pk-pending",
    createdAt: iso(0, 9),
  },
  {
    id: "nt-2",
    userId: HOUSEHOLD_ID,
    type: "PICKUP_STATUS_UPDATE",
    title: "Collector assigned",
    message: "Rahim Uddin will collect your metal and e-waste today.",
    isRead: true,
    relatedPickupRequestId: "pk-assigned",
    createdAt: iso(-1, 18),
  },
  {
    id: "nt-3",
    userId: COLLECTOR_ID,
    type: "PICKUP_STATUS_UPDATE",
    title: "Offer accepted",
    message: "Nusrat Jahan accepted your offer for today.",
    isRead: false,
    relatedPickupRequestId: "pk-assigned",
    createdAt: iso(-1, 18),
  },
];

export const collectorsDirectory: (CollectorListing & { lat: number; lng: number })[] = [
  { id: COLLECTOR_ID, fullName: "Rahim Uddin", avatarUrl: null, phone: "01811000000", averageRating: 4.7, totalRatings: 38, vehicleType: "MOTORCYCLE_VAN", serviceArea: "Dhanmondi", distanceKm: null, lat: 23.7465, lng: 90.376 },
  { id: "mock-collector-2", fullName: "Kamal Hossain", avatarUrl: null, phone: "01822000000", averageRating: 4.3, totalRatings: 12, vehicleType: "BICYCLE_VAN", serviceArea: "Mohammadpur", distanceKm: null, lat: 23.7662, lng: 90.3589 },
  { id: "mock-collector-3", fullName: "Shirin Akhter", avatarUrl: null, phone: "01833000000", averageRating: 4.9, totalRatings: 64, vehicleType: "PICKUP_TRUCK", serviceArea: "Gulshan", distanceKm: null, lat: 23.7925, lng: 90.4078 },
  { id: "mock-collector-4", fullName: "Jamal Mia", avatarUrl: null, phone: "01844000000", averageRating: null, totalRatings: 0, vehicleType: "MOTORCYCLE_VAN", serviceArea: "Lalbagh", distanceKm: null, lat: 23.7189, lng: 90.3882 },
];

export const referralDashboard: ReferralDashboard = {
  referralCode: "NUSRAT5K",
  friendsInvited: 4,
  successfulReferrals: 2,
  referralPointsEarned: 200,
  milestonesClaimed: [],
  history: [
    { id: "rf-1", friendName: "Sadia Rahman", registrationDate: iso(-45), firstPickupStatus: "Completed", rewardStatus: "Credited", greenPointsEarned: "+100" },
    { id: "rf-2", friendName: "Tanvir Ahmed", registrationDate: iso(-30), firstPickupStatus: "Completed", rewardStatus: "Credited", greenPointsEarned: "+100" },
    { id: "rf-3", friendName: "Mitu Begum", registrationDate: iso(-6), firstPickupStatus: "Scheduled", rewardStatus: "Pending", greenPointsEarned: "0" },
    { id: "rf-4", friendName: "Arif Hasan", registrationDate: iso(-2), firstPickupStatus: "No pickup yet", rewardStatus: "Pending", greenPointsEarned: "0" },
  ],
};

export const payments: PaymentRecord[] = [
  {
    id: "pay-1",
    pickupId: "pk-done",
    customerId: HOUSEHOLD_ID,
    payerId: COLLECTOR_ID,
    amount: 148.8,
    paymentMethod: "COD",
    status: "COMPLETED",
    transactionId: null,
    createdAt: iso(-9, 16),
    customer: { fullName: users[HOUSEHOLD_ID].fullName, email: users[HOUSEHOLD_ID].email },
    payer: { fullName: users[COLLECTOR_ID].fullName, email: users[COLLECTOR_ID].email },
  },
];

export const wasteScans: (WasteAnalysisReport & { requesterId: string })[] = [
  {
    id: "scan-1",
    requesterId: HOUSEHOLD_ID,
    photoUrls: [],
    description: null,
    suggestedCategory: "PAPER",
    objectType: "Corrugated cardboard boxes",
    visualCondition: "Dry, flattened",
    visibleDamage: null,
    additionalQuestions: [],
    userAnswers: {},
    isRecyclable: true,
    recyclabilityLevel: "High",
    recyclabilityReason: "Clean, dry cardboard is readily recycled.",
    preparationTip: "Keep it dry and remove plastic tape.",
    confidence: 0.94,
    aiSummary: "A stack of flattened shipping boxes in good condition.",
    estimatedValueMin: 80,
    estimatedValueMax: 110,
    estimatedValueBasis: "About 8–10 kg at ৳10–11/kg",
    environmentalImpactStatement: "Recycling 50 kg of cardboard saves roughly one tree's worth of new pulp.",
    estimatedLandfillDiversionKg: 9,
    estimatedCo2BenefitKg: 7.2,
    needsAdminReview: false,
    createdAt: iso(-3, 11),
  },
];

/** The canned result a new scan returns; it asks one follow-up before estimating. */
export function newScanReport(id: string, photoUrls: string[], description: string | null): WasteAnalysisReport & { requesterId: string } {
  return {
    id,
    requesterId: HOUSEHOLD_ID,
    photoUrls,
    description,
    suggestedCategory: "ELECTRONIC",
    objectType: "Laptop computer",
    visualCondition: "Worn casing, screen intact",
    visibleDamage: "Scratches on lid",
    additionalQuestions: ["Does it still power on?"],
    userAnswers: null,
    isRecyclable: true,
    recyclabilityLevel: "Medium",
    recyclabilityReason: "Contains recoverable metals; the battery needs separate handling.",
    preparationTip: "Remove the battery if you can and wipe your data first.",
    confidence: 0.88,
    aiSummary: "An older laptop with cosmetic wear.",
    estimatedValueMin: null,
    estimatedValueMax: null,
    estimatedValueBasis: null,
    environmentalImpactStatement: "Recovers copper, aluminium and gold, and keeps heavy metals out of landfill.",
    estimatedLandfillDiversionKg: 2.1,
    estimatedCo2BenefitKg: 18,
    needsAdminReview: false,
    createdAt: new Date().toISOString(),
  };
}

export const complaints: Complaint[] = [
  {
    id: "cp-1",
    complainantId: HOUSEHOLD_ID,
    againstUserId: "mock-collector-2",
    description: "The collector arrived two hours late and didn't call ahead.",
    status: "RESOLVED",
    resolutionNotes: "We've spoken to the collector about punctuality. Thanks for flagging it.",
    resolvedAt: iso(-25),
    photos: [],
    createdAt: iso(-28),
    complainant: { id: HOUSEHOLD_ID, fullName: users[HOUSEHOLD_ID].fullName },
    againstUser: { id: "mock-collector-2", fullName: "Kamal Hossain" },
    pickupRequest: { id: "pk-cancelled", status: "CANCELLED", pickupFormattedAddress: profiles[HOUSEHOLD_ID].formattedAddress! },
  },
];

export const messages: ChatMessage[] = [
  {
    id: "msg-1",
    senderId: COLLECTOR_ID,
    receiverId: HOUSEHOLD_ID,
    content: "Assalamu alaikum, I'll be there around 11. Is the 3rd floor right?",
    isRead: false,
    createdAt: iso(0, 9),
  },
];

export const stockLines: StockLine[] = [
  { id: "st-1", material: "PAPER", weightKg: 12.4 },
  { id: "st-2", material: "GLASS", weightKg: 3.1 },
  { id: "st-3", material: "PLASTIC", weightKg: 7.5 },
  { id: "st-4", material: "METAL", weightKg: 3.2 },
];

export const handovers: Handover[] = [
  {
    id: "ho-1",
    status: "ACCEPTED",
    totalWeightKg: 48.6,
    materials: [
      { id: "ho-1-a", material: "PAPER", weightKg: 30 },
      { id: "ho-1-b", material: "PLASTIC", weightKg: 18.6 },
    ],
    createdAt: iso(-14),
    reviewedAt: iso(-12),
  },
];

/** The collector's running route, if one was started this session. */
export const activeRoute: { current: ActiveRoute | null } = { current: null };
