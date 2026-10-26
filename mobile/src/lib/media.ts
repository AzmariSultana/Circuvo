import { env } from "./env";

const TRANSFORMS = {
  avatar: "c_fill,g_face,w_256,h_256,q_auto,f_auto",
  photo: "c_limit,w_1080,q_auto,f_auto",
} as const;

/** Server stores Cloudinary public_ids (or absolute URLs); mirrors web `resolveAvatarUrl`. */
export function resolveImageUrl(idOrUrl: string | null | undefined, kind: keyof typeof TRANSFORMS = "photo"): string | null {
  if (!idOrUrl) return null;
  // Absolute URLs, plus local picker and mock URIs (blob:, file:, content:), render as-is.
  if (/^(https?|blob|file|content|data):/.test(idOrUrl)) return idOrUrl;
  if (!env.cloudinaryCloudName) return null;
  return `https://res.cloudinary.com/${env.cloudinaryCloudName}/image/upload/${TRANSFORMS[kind]}/${idOrUrl}`;
}
