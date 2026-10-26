import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

/**
 * The server's CSRF check passes when `x-csrf-token` matches the `csrf_token`
 * cookie, or when `Origin` is in its CLIENT_ORIGIN allowlist (server/src/lib/csrf.ts).
 *
 * - Web preview: the cookie is readable from `document.cookie` (cookies ignore ports on localhost).
 * - Native: the token is captured from `Set-Cookie` on auth responses where the platform
 *   exposes it; the API client also sends the configured `Origin` as the fallback path.
 */

const STORAGE_KEY = "circuvo.csrf";
const CSRF_COOKIE = /(?:^|[;,]\s*)csrf_token=([^;,]+)/;

let cached: string | null = null;

export async function loadCsrfToken(): Promise<void> {
  if (Platform.OS === "web") return;
  cached = await SecureStore.getItemAsync(STORAGE_KEY);
}

export function readCsrfToken(): string | null {
  if (Platform.OS === "web") {
    const match = typeof document === "undefined" ? null : document.cookie.match(CSRF_COOKIE);
    return match ? decodeURIComponent(match[1]) : null;
  }
  return cached;
}

/** Call with every response; persists a rotated token when the server sets one. */
export function captureCsrfToken(headers: Headers): void {
  if (Platform.OS === "web") return;
  const match = headers.get("set-cookie")?.match(CSRF_COOKIE);
  if (!match || match[1] === cached) return;
  cached = decodeURIComponent(match[1]);
  void SecureStore.setItemAsync(STORAGE_KEY, cached);
}

export async function clearCsrfToken(): Promise<void> {
  cached = null;
  if (Platform.OS !== "web") await SecureStore.deleteItemAsync(STORAGE_KEY);
}
