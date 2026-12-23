import type { Role } from "@prisma/client";
import { env } from "./env";

/** Returns true when `email` matches the single configured `ADMIN_EMAIL` (case-insensitive). */
export function isAllowedAdminEmail(
  email: string | null | undefined,
  allowedEmail: string = env.ADMIN_EMAIL,
): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === allowedEmail.trim().toLowerCase();
}

/**
 * Non-admin accounts are unaffected. An ADMIN account is only allowed when its
 * email matches `ADMIN_EMAIL` in the environment.
 */
export function isAuthorizedAdminAccount(
  user: { role: Role; email: string | null },
  allowedEmail: string = env.ADMIN_EMAIL,
): boolean {
  if (user.role !== "ADMIN") return true;
  return isAllowedAdminEmail(user.email, allowedEmail);
}
