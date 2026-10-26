import { appendFile, request, type UploadFile } from "./client";

/** Uploads 1–4 waste photos to Cloudinary via the server; returns their stored ids. */
export async function uploadWastePhotos(files: UploadFile[]): Promise<string[]> {
  const form = new FormData();
  for (const file of files) await appendFile(form, "photos", file);
  const { urls } = await request<{ urls: string[] }>("/waste-photos", { method: "POST", body: form });
  return urls;
}
