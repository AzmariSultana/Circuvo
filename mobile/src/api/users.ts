import { request } from "./client";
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
  avatarUrl: string | null;
  collectorProfile: CollectorProfile | null;
}

export const getMyProfile = () => request<{ user: UserProfile }>("/users/me");
