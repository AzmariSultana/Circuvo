import { appendFile, request, type UploadFile } from "./client";
import type { AccountType, Role, VehicleType } from "./types";

export type VerificationStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface CollectorProfile {
  vehicleType: VehicleType;
  vehicleNumber: string;
  serviceArea: string;
  verificationStatus: VerificationStatus;
  verificationRejectionReason: string | null;
  averageRating: number | null;
  totalRatings: number;
}

export interface UserProfile {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  role: Role;
  accountType: AccountType | null;
  formattedAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
  cityCorporation?: "DNCC" | "DSCC" | null;
  avatarUrl: string | null;
  collectorProfile: CollectorProfile | null;
  /** Changed details waiting for admin review (the account is paused meanwhile). */
  pendingProfileUpdate?: { id: string; createdAt: string } | null;
}

export const getMyProfile = () => request<{ user: UserProfile }>("/users/me");

export interface UpdateProfileInput {
  fullName?: string;
  email?: string;
  phone?: string | null;
  /** Address fields travel together; the server trusts them as sent. */
  placeId?: string;
  formattedAddress?: string;
  latitude?: number;
  longitude?: number;
  cityCorporation?: "DNCC" | "DSCC" | null;
}

export const updateMyProfile = (input: UpdateProfileInput) =>
  request<{ user: UserProfile }>("/users/me", { method: "PATCH", body: input });

/** Server limit: one image, 2 MB. */
export async function uploadAvatar(file: UploadFile): Promise<UserProfile> {
  const form = new FormData();
  await appendFile(form, "avatar", file);
  return (await request<{ user: UserProfile }>("/users/me/avatar", { method: "POST", body: form })).user;
}
