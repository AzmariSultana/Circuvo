import type { UserProfile } from "@/lib/api/users";
import type { DealerDashboardResponse } from "@/lib/api/dealers";

/**
 * missing: profile not complete yet; pending: complete, waiting for the first approval;
 * review: approved before, paused while changed sensitive details are checked;
 * rejected: rejected or approval withdrawn, with the admin's reason.
 */
export type AccountLockStatus = "missing" | "pending" | "review" | "rejected";

export interface LockItem {
  key: "photo" | "vehicle" | "license" | "nid" | "area" | "businessName" | "tradeLicense" | "address";
  done: boolean;
}

export function collectorLockItems(profile: UserProfile | null): LockItem[] {
  const c = profile?.collectorProfile;
  return [
    { key: "photo", done: Boolean(profile?.avatarUrl) },
    { key: "vehicle", done: Boolean(c?.vehicleNumber?.trim()) },
    { key: "license", done: Boolean(c?.licenseNumber?.trim()) },
    { key: "nid", done: Boolean(c?.nidNumber?.trim()) },
    { key: "area", done: Boolean(c?.serviceArea?.trim()) },
  ];
}

/**
 * A collector is locked out of everything except their profile page until their details are
 * complete and an admin has approved them (the server enforces the same rule). Single source of
 * truth for the web gate: every collector page besides /collector/profile defers to it.
 */
export function getCollectorLockStatus(profile: UserProfile | null): AccountLockStatus | null {
  const status = profile?.collectorProfile?.verificationStatus;
  if (status === "APPROVED") return null;
  if (status === "PENDING" && profile?.pendingProfileUpdate) return "review";
  if (collectorLockItems(profile).some((i) => !i.done)) return "missing";
  if (status === "REJECTED") return "rejected";
  return "pending";
}

type DealerProfile = DealerDashboardResponse["profile"] | null | undefined;

export function dealerLockItems(profile: DealerProfile): LockItem[] {
  return [
    { key: "businessName", done: Boolean(profile?.businessName?.trim()) },
    { key: "tradeLicense", done: Boolean(profile?.tradeLicenseNumber?.trim()) },
    { key: "address", done: Boolean(profile?.formattedAddress?.trim() || profile?.serviceArea?.trim()) },
  ];
}

/** Same gate for dealers: only /dealer/profile is open until an admin approves the business. */
export function getDealerLockStatus(profile: DealerProfile): AccountLockStatus | null {
  if (profile?.verificationStatus === "APPROVED") return null;
  if (dealerLockItems(profile).some((i) => !i.done)) return "missing";
  if (profile?.verificationStatus === "REJECTED") return "rejected";
  return "pending";
}
