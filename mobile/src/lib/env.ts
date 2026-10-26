import { z } from "zod";

const schema = z.object({
  apiUrl: z.url({ error: "EXPO_PUBLIC_API_URL must be a URL like http://localhost:4000/api/v1" }),
  appOrigin: z.url({ error: "EXPO_PUBLIC_APP_ORIGIN must be an origin listed in the server's CLIENT_ORIGIN" }),
  cloudinaryCloudName: z.string(),
});

// EXPO_PUBLIC_* values are inlined at build time, so each must be referenced literally.
const parsed = schema.safeParse({
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  appOrigin: process.env.EXPO_PUBLIC_APP_ORIGIN,
  cloudinaryCloudName: process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "",
});

if (!parsed.success) {
  const issues = parsed.error.issues.map((issue) => `  - ${issue.message}`).join("\n");
  throw new Error(`Invalid mobile environment:\n${issues}\n\nCopy mobile/.env.example to mobile/.env and fill it in.`);
}

export const env = {
  ...parsed.data,
  apiUrl: parsed.data.apiUrl.replace(/\/$/, ""),
  apiOrigin: new URL(parsed.data.apiUrl).origin,
};
