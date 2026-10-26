import type { AppNotification } from "../notifications";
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
    hasPayment: true,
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
