/** Shared API types, ported from web/lib/api/*. Keep in sync with the server's response shapes. */

export type Role = "USER" | "COLLECTOR" | "ADMIN" | "GOVERNMENT";
export type SelectableRole = Extract<Role, "USER" | "COLLECTOR">;
export type AccountType = "HOUSEHOLD";
export type MembershipLevel = "BRONZE" | "SILVER" | "GOLD" | "PLATINUM";
export type VehicleType = "BICYCLE_VAN" | "MOTORCYCLE_VAN" | "PICKUP_TRUCK" | "TRUCK";

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
}

export interface PageParams {
  cursor?: string;
  limit?: number;
}

export interface AuthUser {
  id: string;
  email: string;
  phone: string | null;
  fullName: string;
  role: Role;
  accountType: AccountType | null;
  isEmailVerified: boolean;
  hasPassword: boolean;
  /** Cloudinary public_id or absolute URL — resolve with `resolveImageUrl`. */
  avatarUrl: string | null;
  cityCorporation?: "DNCC" | "DSCC" | null;
  mustChangePassword?: boolean;
  membershipLevel: MembershipLevel;
  membershipBadge: string;
  totalGreenPoints: number;
  createdAt: string;
  formattedAddress?: string;
}
