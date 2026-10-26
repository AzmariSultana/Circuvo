import { appendFile, request, type UploadFile } from "./client";

export type ComplaintStatus = "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED";

/** Complaints are reviewed by admins (server/src/routes/complaints.ts). */
export interface Complaint {
  id: string;
  complainantId: string;
  againstUserId: string | null;
  description: string;
  status: ComplaintStatus;
  resolutionNotes: string | null;
  resolvedAt: string | null;
  photos: string[];
  createdAt: string;
  complainant?: { id: string; fullName: string } | null;
  againstUser?: { id: string; fullName: string } | null;
  pickupRequest?: { id: string; status: string; pickupDate?: string; pickupFormattedAddress?: string } | null;
}

export interface NewComplaint {
  /** The pickup it concerns; the server also accepts a unique prefix or suffix. */
  pickupId: string;
  /** The other party on that pickup, when the complaint is about them. */
  againstUserId?: string;
  /** 10–1000 characters. */
  description: string;
  /** Up to 2 photos, 2 MB each. */
  photos: UploadFile[];
}

export const MAX_COMPLAINT_PHOTOS = 2;

export async function createComplaint(input: NewComplaint): Promise<Complaint> {
  const form = new FormData();
  form.append("requestId", input.pickupId);
  form.append("description", input.description);
  if (input.againstUserId) form.append("againstUserId", input.againstUserId);
  for (const photo of input.photos) await appendFile(form, "photos", photo);
  const { complaint } = await request<{ complaint: Complaint }>("/complaints", { method: "POST", body: form });
  return complaint;
}

export const listComplaints = () => request<{ complaints: Complaint[] }>("/complaints");
