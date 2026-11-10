import { authFetch } from "./auth";
import type { PaginatedResult } from "@/hooks/useCursorPagination";

export type SupportThreadStatus = "OPEN" | "RESOLVED";

export interface SupportMessage {
  id: string;
  threadId: string;
  senderId: string | null;
  senderRole: "USER" | "COLLECTOR" | "ADMIN" | "GOVERNMENT";
  content: string;
  createdAt: string;
}

export interface SupportThreadSummary {
  id: string;
  userId: string;
  status: SupportThreadStatus;
  lastMessageAt: string;
  lastMessagePreview: string;
  unreadByUser: number;
  unreadByAdmin: number;
  createdAt: string;
  updatedAt: string;
}

export interface SupportUserSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "USER" | "COLLECTOR" | "ADMIN" | "GOVERNMENT";
  avatarUrl: string | null;
}

export interface AdminSupportThread extends SupportThreadSummary {
  user: SupportUserSummary;
}

export interface SupportThreadResponse {
  hotline: string;
  thread: SupportThreadSummary | null;
  messages: SupportMessage[];
  nextCursor: string | null;
}

export function getSupportThread(params?: {
  cursor?: string;
  limit?: number;
}): Promise<SupportThreadResponse> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return authFetch<SupportThreadResponse>(`/support/thread${query ? `?${query}` : ""}`);
}

export function sendSupportMessage(
  content: string,
): Promise<{ thread: SupportThreadSummary; message: SupportMessage }> {
  return authFetch<{ thread: SupportThreadSummary; message: SupportMessage }>("/support/messages", {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}

export function markSupportThreadRead(): Promise<{ success: boolean }> {
  return authFetch<{ success: boolean }>("/support/read", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function getAdminSupportThreads(params?: {
  cursor?: string;
  limit?: number;
  status?: "ALL" | SupportThreadStatus;
  search?: string;
}): Promise<PaginatedResult<AdminSupportThread>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.status) qs.set("status", params.status);
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString();
  return authFetch<PaginatedResult<AdminSupportThread>>(
    `/admin/support/threads${query ? `?${query}` : ""}`,
  );
}

export function getAdminSupportThreadMessages(
  threadId: string,
  params?: { cursor?: string; limit?: number },
): Promise<{
  thread: AdminSupportThread;
  messages: SupportMessage[];
  nextCursor: string | null;
}> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return authFetch(
    `/admin/support/threads/${encodeURIComponent(threadId)}/messages${query ? `?${query}` : ""}`,
  );
}

export function sendAdminSupportMessage(
  threadId: string,
  content: string,
): Promise<{ thread: AdminSupportThread; message: SupportMessage }> {
  return authFetch<{ thread: AdminSupportThread; message: SupportMessage }>(
    `/admin/support/threads/${encodeURIComponent(threadId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ content }),
    },
  );
}

export function markAdminSupportThreadRead(
  threadId: string,
): Promise<{ thread: AdminSupportThread }> {
  return authFetch<{ thread: AdminSupportThread }>(
    `/admin/support/threads/${encodeURIComponent(threadId)}/read`,
    {
      method: "POST",
      body: JSON.stringify({}),
    },
  );
}

export function updateAdminSupportThreadStatus(
  threadId: string,
  status: SupportThreadStatus,
): Promise<{ thread: AdminSupportThread }> {
  return authFetch<{ thread: AdminSupportThread }>(
    `/admin/support/threads/${encodeURIComponent(threadId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    },
  );
}
