import { request } from "./client";

/**
 * Household ↔ collector chat. Messages are sent over the socket (`send_message`,
 * allowed only while the two share an active pickup); history and read state are REST.
 */
export interface ChatMessage {
  id: string;
  senderId: string;
  receiverId: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export const getChatHistory = (otherUserId: string, cursor?: string) =>
  request<{ messages: ChatMessage[]; nextCursor?: string }>(`/messages/chat/${encodeURIComponent(otherUserId)}`, {
    query: { limit: 50, cursor },
  });

export const markChatRead = (otherUserId: string) =>
  request<{ success: boolean }>(`/messages/chat/${encodeURIComponent(otherUserId)}/read`, { method: "PATCH" });

/** Ids of people with at least one unread message to the current user. */
export const getUnreadSenders = () => request<{ senderIds: string[] }>("/messages/unread-senders");
