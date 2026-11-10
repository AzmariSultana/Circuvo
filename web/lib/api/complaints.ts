import { authFetch, readCsrfToken } from "./auth";

export type ComplaintStatus = "OPEN" | "IN_REVIEW" | "RESOLVED" | "DISMISSED";

export interface Complaint {
  id: string;
  pickupRequestId: string | null;
  complainantId: string;
  againstUserId: string | null;
  description: string;
  status: ComplaintStatus;
  resolutionNotes: string | null;
  resolvedAt: string | null;
  resolvedByAdminId: string | null;
  targetReply?: string | null;
  targetRepliedAt?: string | null;
  photos: string[];
  createdAt: string;
  updatedAt: string;
  againstUser?: {
    id: string;
    fullName: string;
    email?: string | null;
    phone?: string | null;
    role?: string;
  } | null;
  complainant?: {
    id: string;
    fullName: string;
    email?: string | null;
    phone?: string | null;
    role?: string;
  } | null;
  pickupRequest?: {
    id: string;
    status: string;
    timeSlotStart?: string;
    pickupDate?: string;
    pickupFormattedAddress?: string | null;
    stopEvents?: {
      id: string;
      reason: string;
      customReason: string | null;
      createdAt: string;
      collector: { id: string; fullName: string };
    }[];
  } | null;
  resolvedByAdmin?: {
    id: string;
    fullName: string;
  } | null;
}

export async function createComplaint(data: FormData): Promise<{ complaint: Complaint }> {
  return authFetch<{ complaint: Complaint }>("/complaints", {
    method: "POST",
    body: data,
    headers: {
      "x-csrf-token": readCsrfToken(),
    },
  });
}

export async function getMyComplaints(): Promise<{ complaints: Complaint[] }> {
  return authFetch<{ complaints: Complaint[] }>("/complaints");
}

export async function replyToComplaint(id: string, reply: string): Promise<{ complaint: Complaint }> {
  return authFetch<{ complaint: Complaint }>(`/complaints/${encodeURIComponent(id)}/reply`, {
    method: "POST",
    body: JSON.stringify({ reply }),
    headers: {
      "x-csrf-token": readCsrfToken(),
    },
  });
}
