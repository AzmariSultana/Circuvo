import { authFetch, readCsrfToken } from "./auth";

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface GetMessagesResponse {
  messages: Message[];
  nextCursor?: string;
}

export async function getChatHistory(targetUserId: string, cursor?: string, limit: number = 50): Promise<GetMessagesResponse> {
  const query = new URLSearchParams({ limit: limit.toString() });
  if (cursor) {
    query.set("cursor", cursor);
  }
  return authFetch(`/messages/chat/${targetUserId}?${query.toString()}`);
}

export interface GetUnreadSendersResponse {
  senderIds: string[];
}

/** Distinct senders with at least one unread message addressed to the current user. */
export async function getUnreadMessageSenders(): Promise<GetUnreadSendersResponse> {
  return authFetch("/messages/unread-senders");
}

/** Marks every unread message from `targetUserId` to the current user as read. */
export async function markConversationRead(targetUserId: string): Promise<{ success: boolean }> {
  return authFetch(`/messages/chat/${targetUserId}/read`, {
    method: "PATCH",
    headers: { "x-csrf-token": readCsrfToken() },
  });
}
