import type { UserProfile } from "@/lib/api/users";

export type CollectorLockStatus = "missing" | "rejected" | "pending";

/**
 * A collector is locked out of everything except their profile page until
 * their vehicle/identity info is complete AND an admin has approved them.
 * Keep this the single source of truth for that gate - every collector page
 * (besides /collector/profile) should defer to it via DashboardShell.
 */
export function getCollectorLockStatus(profile: UserProfile | null): CollectorLockStatus | null {
  if (profile?.collectorProfile?.verificationStatus === "APPROVED") return null;

  const hasMissingInfo =
    !profile?.collectorProfile ||
    !profile.avatarUrl ||
    !profile.collectorProfile.vehicleNumber.trim() ||
    !profile.collectorProfile.licenseNumber.trim() ||
    !profile.collectorProfile.nidNumber?.trim() ||
    !profile.collectorProfile.serviceArea.trim();

  if (hasMissingInfo) return "missing";
  if (profile?.collectorProfile?.verificationStatus === "REJECTED") return "rejected";
  return "pending";
}
