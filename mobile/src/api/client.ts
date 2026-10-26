import { File } from "expo-file-system";
import { Platform } from "react-native";

import { captureCsrfToken, readCsrfToken } from "@/lib/csrf";
import { env } from "@/lib/env";

import { ApiError } from "./errors";
import { mockRequest } from "./mock/server";

export { ApiError };

/**
 * Port of web/lib/api/auth.ts#authFetch: same envelope, same single retry after
 * a silent refresh. CSRF headers are attached to every mutating request here
 * instead of per call site.
 */

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
type Query = Record<string, string | number | boolean | undefined | null>;

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
}

const NO_REFRESH_PATHS = new Set([
  "/auth/refresh",
  "/auth/login",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

const unauthorizedListeners = new Set<() => void>();

/** Notified when a request stays 401 after a refresh attempt — the session is gone. */
export function onUnauthorized(listener: () => void): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

function buildUrl(path: string, query?: Query): string {
  const url = `${env.apiUrl}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") params.set(key, String(value));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

function buildHeaders(method: Method, isFormData: boolean): Record<string, string> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (!isFormData) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const token = readCsrfToken();
    if (token) headers["x-csrf-token"] = token;
    // Browsers set Origin themselves and forbid overriding it.
    if (Platform.OS !== "web") headers.Origin = env.appOrigin;
  }
  return headers;
}

async function send<T>(path: string, options: RequestOptions, isRetry: boolean): Promise<T> {
  const method = options.method ?? "GET";
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;

  let res: Response;
  try {
    res = await fetch(buildUrl(path, options.query), {
      method,
      credentials: "include",
      headers: buildHeaders(method, isFormData),
      body: options.body === undefined ? undefined : isFormData ? (options.body as FormData) : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") throw err;
    // The user only sees the generic message; keep the real cause in the Metro log.
    if (__DEV__) console.warn(`[api] ${method} ${path} failed:`, err);
    throw new ApiError(0, "NETWORK_ERROR", "Can't reach Circuvo. Check your connection and try again.");
  }

  captureCsrfToken(res.headers);

  let body: { data?: T; error?: { code?: string; message?: string } | string; message?: string } | undefined;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }

  if (res.ok && body && !body.error) return body.data as T;

  if (res.status === 401 && !isRetry && !NO_REFRESH_PATHS.has(path) && (await refreshSession())) {
    return send<T>(path, options, true);
  }

  if (res.status === 401 && !NO_REFRESH_PATHS.has(path)) {
    unauthorizedListeners.forEach((listener) => listener());
  }

  // Most routes use { error: { code, message } }; payments uses { error: "CODE", message }.
  const error = body?.error;
  const code = typeof error === "string" ? error : (error?.code ?? "UNKNOWN_ERROR");
  const message =
    (typeof error === "object" && error?.message) || body?.message || "Something went wrong. Please try again.";
  throw new ApiError(res.status, code, message);
}

export function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (env.mockApi) return mockRequest<T>(path, options);
  return send<T>(path, options, false);
}

let inFlightRefresh: Promise<boolean> | null = null;

/** Rotates the cookie pair. Concurrent callers share one request (rotation revokes the old token). */
export function refreshSession(): Promise<boolean> {
  inFlightRefresh ??= request<{ success: boolean }>("/auth/refresh", { method: "POST" })
    .then(() => true)
    .catch((err: unknown) => {
      if (err instanceof ApiError && err.status === 401) return false;
      throw err;
    })
    .finally(() => {
      inFlightRefresh = null;
    });
  return inFlightRefresh;
}

/** A local file picked with expo-image-picker, appended to FormData the React Native way. */
export interface UploadFile {
  uri: string;
  name: string;
  type: string;
}

export async function appendFile(form: FormData, field: string, file: UploadFile): Promise<void> {
  if (Platform.OS === "web") {
    const blob = await (await fetch(file.uri)).blob();
    form.append(field, blob, file.name);
    return;
  }
  // Expo's native fetch serializes parts that expose bytes(), name and type;
  // React Native's { uri, name, type } descriptors are rejected.
  const part = { name: file.name, type: file.type, bytes: () => new File(file.uri).bytes() };
  form.append(field, part as unknown as Blob);
}
