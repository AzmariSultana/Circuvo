import Constants from "expo-constants";
import { Platform } from "react-native";
import { z } from "zod";

const schema = z.object({
  apiUrl: z.url({ error: "EXPO_PUBLIC_API_URL must be a URL like http://localhost:4000/api/v1" }),
  appOrigin: z.url({ error: "EXPO_PUBLIC_APP_ORIGIN must be an origin listed in the server's CLIENT_ORIGIN" }),
  cloudinaryCloudName: z.string(),
  supportHotline: z.string(),
  mockApi: z.boolean(),
});

// EXPO_PUBLIC_* values are inlined at build time, so each must be referenced literally.
const parsed = schema.safeParse({
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  appOrigin: process.env.EXPO_PUBLIC_APP_ORIGIN,
  cloudinaryCloudName: process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "",
  // Same number as the web's NEXT_PUBLIC_SUPPORT_HOTLINE (and its default).
  supportHotline: process.env.EXPO_PUBLIC_SUPPORT_HOTLINE?.trim() || "01234567891",
  // Dev-only in-memory API (src/api/mock); never honoured in release builds.
  mockApi: __DEV__ && process.env.EXPO_PUBLIC_MOCK_API === "1",
});

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `  - ${issue.message}`).join("\n");
  throw new Error(`Invalid mobile environment:\n${issues}\n\nCopy mobile/.env.example to mobile/.env and fill it in.`);
}

const LOOPBACK = new Set(["localhost", "127.0.0.1"]);

/**
 * On a phone or emulator, "localhost" is the device itself. In development the
 * app was loaded from the dev machine (Expo's hostUri, e.g. 192.168.0.10:8081),
 * so a loopback API host is pointed at that machine instead. Release builds and
 * the web preview use the configured URL unchanged.
 */
function resolveApiUrl(configured: string): string {
  const url = new URL(configured);
  const devHost = Constants.expoConfig?.hostUri?.split(":")[0];
  if (__DEV__ && Platform.OS !== "web" && devHost && LOOPBACK.has(url.hostname)) {
    url.hostname = devHost;
  }
  return url.toString().replace(/\/$/, "");
}

const apiUrl = resolveApiUrl(parsed.data.apiUrl);

export const env = {
  ...parsed.data,
  apiUrl,
  apiOrigin: new URL(apiUrl).origin,
};
