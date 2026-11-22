import { publicEnv } from "../env";
import { currentPortal, portalFromPath, type Portal } from "../portal";

export type Role = "USER" | "COLLECTOR" | "DEALER" | "ADMIN" | "GOVERNMENT";

export type SelectableRole = Extract<Role, "USER" | "COLLECTOR" | "DEALER">;

export type AccountType = "HOUSEHOLD";

export type MembershipLevel = "BRONZE" | "SILVER" | "GOLD" | "PLATINUM";
export type PlatinumGift = "TREE_SAPLING" | "ECO_TOTE_BAG" | "REUSABLE_WATER_BOTTLE";

export interface AuthUser {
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
  avatarUrl: string | null;
  cityCorporation?: "DNCC" | "DSCC" | null;
  mustChangePassword?: boolean;
  membershipLevel: MembershipLevel;
  membershipBadge: string;
  totalGreenPoints: number;
  giftClaimed: boolean;
  selectedGift: PlatinumGift | null;
  nextGiftEligibleDate: string | null;
  discountCouponClaimed?: boolean;
  nextDiscountEligibleDate?: string | null;
  createdAt: string;
  formattedAddress?: string;
  collectorProfile?: any;
  dealerProfile?: any;
}

export interface ApiError {
  code: string;
  message: string;
  params?: Record<string, string | number>;
}

export class AuthApiError extends Error {
  code: string;
  status: number;
  params?: Record<string, string | number>;

  constructor(status: number, error: ApiError) {
    super(error.message);
    this.name = "AuthApiError";
    this.code = error.code;
    this.status = status;
    this.params = error.params;
  }
}

const API_BASE_URL = publicEnv.NEXT_PUBLIC_API_URL;

const SKIP_REFRESH_RETRY_PATHS = new Set([
  "/auth/refresh",
  "/auth/login",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

export async function authFetch<T>(
  path: string,
  init: RequestInit & { skipCsrf?: boolean; portal?: Portal } = {},
  _isRetryAfterRefresh = false,
): Promise<T> {
  const isFormData = typeof FormData !== "undefined" && init.body instanceof FormData;
  const method = (init.method ?? "GET").toUpperCase();
  const portal = init.portal ?? currentPortal();
  // Every state-changing call carries the CSRF token (double-submit cookie);
  // read fresh each time because a refresh rotates it.
  const csrfHeader: Record<string, string> =
    method !== "GET" && method !== "HEAD" && !init.skipCsrf ? { "x-csrf-token": readCsrfToken(portal) } : {};

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...init.headers,
      ...csrfHeader,
      "x-circuvo-portal": portal,
    },
  });

  let body: { data?: T; error?: ApiError } | undefined;
  try {
    body = await res.json();
  } catch {
  }

  if (!res.ok || !body || body.error) {
    const canAttemptRefresh =
      res.status === 401 && !_isRetryAfterRefresh && !SKIP_REFRESH_RETRY_PATHS.has(path);

    if (canAttemptRefresh) {
      const refreshed = await refreshSession(portal);
      if (refreshed) {
        return authFetch<T>(path, { ...init, portal }, true);
      }
    }
    // The server enforces account setup; send the user to finish it.
    if (typeof window !== "undefined" && res.status === 403) {
      const code = body?.error?.code;
      if (code === "EMAIL_NOT_VERIFIED" && !window.location.pathname.startsWith("/verify-email")) {
        // Outside React (plain fetch helper), so a hard navigation is the only option here.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign("/verify-email");
      }
    }

    throw new AuthApiError(
      res.status,
      body?.error && typeof body.error === "object"
        ? body.error
        : { code: "UNKNOWN_ERROR", message: "Something went wrong. Please try again." },
    );
  }

  return body.data as T;
}

export function readCsrfToken(portal: Portal = currentPortal()): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)csrf_token_${portal}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : "";
}

export interface SignupInput {
  email?: string;
  phone?: string;
  pin?: string;
  password?: string;
  fullName: string;
  role?: SelectableRole;
  accountType?: AccountType;
  businessName?: string;
  businessType?: "SCRAP_DEALER" | "RECYCLER" | "AGGREGATOR";
  referralCode?: string;
  /** Explicit consent to the Terms and Privacy Policy. */
  acceptTerms?: true;
  preferredLocale?: "bn" | "en";
}

/** Turnstile token header, when bot protection is on. */
const botHeader = (botToken?: string | null): Record<string, string> => (botToken ? { "cf-turnstile-response": botToken } : {});

export function signup(input: SignupInput, botToken?: string | null): Promise<{ user: AuthUser }> {
  return authFetch<{ user: AuthUser }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
    headers: botHeader(botToken),
  });
}

export interface LoginInput {
  identifier: string;
  pin?: string;
  password?: string;
}

/** The sign-in page this is: admins and officers only on their own page, everyone else on the main one. */
function signInPage(): Portal {
  const page = typeof window === "undefined" ? null : portalFromPath(window.location.pathname);
  return page === "admin" || page === "government" ? page : "user";
}

export function login(input: LoginInput): Promise<{ user: AuthUser }> {
  return authFetch<{ user: AuthUser }>("/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
    portal: signInPage(),
  });
}

/** Signs out one portal only (default: the current page's); the others stay signed in. */
export async function logout(portal: Portal = currentPortal()): Promise<{ success: boolean }> {
  const attempts = 3;
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await authFetch<{ success: boolean }>("/auth/logout", { method: "POST", portal });
    } catch (err) {
      lastError = err;
      if (attempt < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const { user } = await authFetch<{ user: AuthUser }>("/auth/me", { method: "GET" });
    return user;
  } catch (err) {
    if (err instanceof AuthApiError && err.status === 401) {
      return null;
    }
    throw err;
  }
}

const inFlightRefresh = new Map<Portal, Promise<boolean>>();

/** Refreshes one portal's session; concurrent callers (and other tabs) share one refresh. */
export function refreshSession(portal: Portal = currentPortal()): Promise<boolean> {
  let pending = inFlightRefresh.get(portal);
  if (!pending) {
    // Serialize refreshes across tabs too (Web Locks): the second tab waits,
    // then refreshes with the cookie the first tab already rotated.
    const run: Promise<boolean> =
      typeof navigator !== "undefined" && navigator.locks
        ? (navigator.locks.request(`circuvo-session-refresh-${portal}`, () => performRefresh(portal)) as unknown as Promise<boolean>) // lock resolves with the callback's awaited value
        : performRefresh(portal);
    pending = run.finally(() => {
      inFlightRefresh.delete(portal);
    });
    inFlightRefresh.set(portal, pending);
  }
  return pending;
}

async function performRefresh(portal: Portal): Promise<boolean> {
  try {
    await authFetch<{ success: boolean }>("/auth/refresh", { method: "POST", portal });
    return true;
  } catch (err) {
    if (err instanceof AuthApiError && err.status === 401) {
      return false;
    }
    throw err;
  }
}

export function verifyEmail(code: string): Promise<{ user: AuthUser }> {
  return authFetch<{ user: AuthUser }>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ code }),
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export function resendVerificationEmail(): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>("/auth/resend-verification-email", {
    method: "POST",
    headers: { "x-csrf-token": readCsrfToken() },
  });
}

export interface ForgotPasswordInput {
  email: string;
}

export function forgotPassword(input: ForgotPasswordInput, botToken?: string | null): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify(input),
    headers: botHeader(botToken),
  });
}

export interface ResetPasswordInput {
  email: string;
  code: string;
  newPassword?: string;
  newPin?: string;
}

export function resetPassword(input: ResetPasswordInput): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getGoogleOAuthUrl(roleChoice?: string, locale?: string): string {
  const url = new URL(`${API_BASE_URL}/auth/google`);
  if (roleChoice) {
    url.searchParams.set("roleChoice", roleChoice);
  }
  if (locale === "bn" || locale === "en") {
    url.searchParams.set("locale", locale);
  }
  return url.toString();
}

export interface SignedInAccount {
  portal: Portal;
  fullName: string;
  role: Role;
  avatarUrl: string | null;
}

/** Every portal this browser is signed in to (names only). */
export async function listSignedInAccounts(): Promise<SignedInAccount[]> {
  const { sessions } = await authFetch<{ sessions: SignedInAccount[] }>("/auth/sessions", { method: "GET" });
  return sessions;
}
