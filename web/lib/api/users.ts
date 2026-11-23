import { publicEnv } from "../env";
import { authFetch, readCsrfToken, type AccountType, type Role } from "./auth";
import type { VehicleType } from "../vehicleType";

export type VerificationStatus = "PENDING" | "APPROVED" | "REJECTED";
export type CityCorporation = "DNCC" | "DSCC";

export interface CollectorProfileSummary {
  vehicleType: VehicleType;
  vehicleNumber: string;
  licenseNumber: string;
  nidNumber: string;
  serviceArea: string;
  serviceAreaPlaceId: string | null;
  serviceAreaLatitude: number | null;
  serviceAreaLongitude: number | null;
  serviceAreaRadiusKm: number | null;
  verificationStatus: VerificationStatus;
  verificationDocumentUrl?: string | null;
  verificationRejectionReason: string | null;
  verificationReviewedAt?: string | null;
  averageRating: number | null;
  totalRatings: number;
  isAvailable?: boolean;
}

export interface ProfileUpdateRequestSummary {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  requestedChanges: Record<string, unknown>;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string | null;
  phone: string | null;
  fullName: string;
  role: Role;
  accountType: AccountType | null;
  isEmailVerified: boolean;
  requiresEmailVerification?: boolean;
  hasPin?: boolean;
  hasPassword: boolean;
  preferredLocale?: "bn" | "en";
  formattedAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
  avatarUrl: string | null;
  emailNotificationsEnabled: boolean;
  rewardsEmailNotificationsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  cityCorporation?: CityCorporation | null;
  collectorProfile: CollectorProfileSummary | null;
  pendingProfileUpdate: ProfileUpdateRequestSummary | null;
  latestRejectedProfileUpdate?: ProfileUpdateRequestSummary | null;
}

export function getMyProfile(): Promise<{ user: UserProfile }> {
  return authFetch<{ user: UserProfile }>("/users/me", { method: "GET" });
}

export interface UpdateProfileInput {
  fullName?: string;
  email?: string | null;
  phone?: string | null;
  cityCorporation?: CityCorporation | null;
  placeId?: string;
  formattedAddress?: string;
  latitude?: number;
  longitude?: number;
  emailNotificationsEnabled?: boolean;
  rewardsEmailNotificationsEnabled?: boolean;
  preferredLocale?: "bn" | "en";
  currentPin?: string;
  currentPassword?: string;
}

export function updateMyProfile(input: UpdateProfileInput): Promise<{ user: UserProfile }> {
  return authFetch<{ user: UserProfile }>("/users/me", {
    method: "PATCH",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function uploadMyAvatar(file: File): Promise<{ user: UserProfile }> {
  const formData = new FormData();
  formData.append("avatar", file);
  return authFetch<{ user: UserProfile }>("/users/me/avatar", {
    method: "POST",
    body: formData,
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

const AVATAR_TRANSFORM = "c_fill,g_face,w_256,h_256,q_auto,f_auto";

export function resolveAvatarUrl(avatarUrl: string | null): string | null {
  if (!avatarUrl) return null;
  if (avatarUrl.startsWith("http://") || avatarUrl.startsWith("https://")) {
    return avatarUrl;
  }
  return `https://res.cloudinary.com/${publicEnv.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME}/image/upload/${AVATAR_TRANSFORM}/${avatarUrl}`;
}

export interface UpdateCollectorProfileInput {
  cityCorporation?: CityCorporation;
  vehicleType: VehicleType;
  vehicleNumber: string;
  licenseNumber: string;
  nidNumber: string;
  serviceArea: string;
  serviceAreaPlaceId?: string;
  serviceAreaLatitude?: number;
  serviceAreaLongitude?: number;
  serviceAreaRadiusKm?: number;
}

export function updateCollectorProfile(
  input: UpdateCollectorProfileInput,
): Promise<{ collectorProfile: CollectorProfileSummary; mode?: "DIRECT" | "UPDATE_REQUEST" | "AREA_REVIEW" }> {
  return authFetch<{ collectorProfile: CollectorProfileSummary; mode?: "DIRECT" | "UPDATE_REQUEST" | "AREA_REVIEW" }>(
    "/users/me/collector-profile",
    {
      method: "PATCH",
      body: JSON.stringify(input),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export function uploadVerificationDocument(
  file: File,
): Promise<{ verificationDocumentUrl: string; collectorProfile: CollectorProfileSummary; mode?: "UPDATE_REQUEST" }> {
  const formData = new FormData();
  formData.append("document", file);
  return authFetch<{ verificationDocumentUrl: string; collectorProfile: CollectorProfileSummary; mode?: "UPDATE_REQUEST" }>(
    "/users/me/verification-document",
    {
      method: "POST",
      body: formData,
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}

export interface ChangePinInput {
  currentPin?: string;
  currentPassword?: string;
  newPin: string;
}

export function changeMyPin(input: ChangePinInput): Promise<{ success: boolean; user: UserProfile }> {
  return authFetch<{ success: boolean; user: UserProfile }>("/users/me/pin", {
    method: "PATCH",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface ChangePasswordInput {
  currentPassword?: string;
  newPassword: string;
}

export function changeMyPassword(input: ChangePasswordInput): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>("/users/me/password", {
    method: "PATCH",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface DeleteAccountInput {
  password?: string;
  pin?: string;
}

export function deleteMyAccount(input: DeleteAccountInput = {}): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>("/users/me", {
    method: "DELETE",
    body: JSON.stringify(input),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface CollectorRating {
  id: string;
  score: number;
  comment: string | null;
  createdAt: string;
  reviewer?: { fullName: string } | null;
}

export function getMyRatings(): Promise<{ ratings: CollectorRating[] }> {
  return authFetch<{ ratings: CollectorRating[] }>("/users/me/ratings", {
    method: "GET",
  });
}

export interface CollectorCategoryStat {
  category: string;
  weight: number;
}

export interface CollectorDailyStat {
  date: string;
  weight: number;
}

export interface CollectorStatsSummary {
  completedPickupsCount: number;
  activePickupsCount: number;
  awaitingPaymentCount: number;
  disputedPaymentsCount: number;
  pendingOffersCount: number;
  totalPaidBdt: number;
  paidPaymentsCount?: number;
  currentStockKg: number;
  pendingHandoverKg: number;
}

export interface CollectorStatsResponse {
  categoryStats: CollectorCategoryStat[];
  dailyStats: CollectorDailyStat[];
  summary?: CollectorStatsSummary;
}

export function getMyStats(): Promise<CollectorStatsResponse> {
  return authFetch<CollectorStatsResponse>("/users/me/stats", {
    method: "GET",
  });
}

/** Household headline totals over every record (kg: weighed, else the estimate midpoint). */
export interface HouseholdStats {
  earnedBdt: number;
  paidPaymentsCount: number;
  pendingBdt: number;
  pendingCount: number;
  completedPickupsCount: number;
  totalKg: number;
  /** Heaviest first; categories with no kg are left out. */
  categoryKg: { category: string; kg: number }[];
  /** Last 6 Dhaka months, oldest first; month is "YYYY-MM". */
  monthlyKg: { month: string; kg: number }[];
}

export function getHouseholdStats(): Promise<HouseholdStats> {
  return authFetch<HouseholdStats>("/users/me/household-stats", {
    method: "GET",
  });
}

export function updateCollectorAvailability(isAvailable: boolean): Promise<{
  isAvailable: boolean;
  collectorProfile: CollectorProfileSummary;
}> {
  return authFetch<{ isAvailable: boolean; collectorProfile: CollectorProfileSummary }>(
    "/users/me/collector-availability",
    {
      method: "PATCH",
      body: JSON.stringify({ isAvailable }),
      headers: { "x-csrf-token": readCsrfToken() },
    },
  );
}
