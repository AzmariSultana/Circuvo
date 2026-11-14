import { ApiError, request } from "./client";
import type { AccountType, AuthUser, SelectableRole } from "./types";

export interface LoginInput {
  /** Email or phone number. */
  identifier: string;
  password: string;
}

export interface SignupInput {
  email: string;
  phone?: string;
  password: string;
  fullName: string;
  role: SelectableRole;
  accountType?: AccountType;
  referralCode?: string;
  /** Explicit consent to the Terms and Privacy Policy (required by the server). */
  acceptTerms: true;
}

export const login = (input: LoginInput) =>
  request<{ user: AuthUser }>("/auth/login", { method: "POST", body: input });

export const signup = (input: SignupInput) =>
  request<{ user: AuthUser }>("/auth/register", { method: "POST", body: input });

export const logout = () => request<{ success: boolean }>("/auth/logout", { method: "POST" });

/** The signed-in user, or null when there is no valid session. */
export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const { user } = await request<{ user: AuthUser }>("/auth/me");
    return user;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export const verifyEmail = (code: string) =>
  request<{ user: AuthUser }>("/auth/verify-email", { method: "POST", body: { code } });

export const resendVerificationEmail = () =>
  request<{ success: boolean }>("/auth/resend-verification-email", { method: "POST" });

export const forgotPassword = (email: string) =>
  request<{ success: boolean }>("/auth/forgot-password", { method: "POST", body: { email } });

export const resetPassword = (input: { email: string; code: string; newPassword: string }) =>
  request<{ success: boolean }>("/auth/reset-password", { method: "POST", body: input });
