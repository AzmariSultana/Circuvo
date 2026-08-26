import { authFetch } from "./auth";
import type { PaginatedResult } from "@/hooks/useCursorPagination";

export interface Feedback {
  id: string;
  willUse: "YES" | "NO" | "MAYBE";
  helpInRealLife: number;
  positiveImpact: number;
  suggestions: string | null;
  dislikes: string | null;
  rating: number;
  createdAt: string;
}

export interface FeedbackStats {
  total: number;
  averages: {
    helpful: number;
    impact: number;
    rating: number;
  };
}

export function listFeedback(params?: { cursor?: string; limit?: number }): Promise<PaginatedResult<Feedback>> {
  const qs = new URLSearchParams();
  if (params?.cursor) qs.set("cursor", params.cursor);
  if (params?.limit) qs.set("limit", String(params.limit));
  const query = qs.toString();
  return authFetch(`/feedback${query ? `?${query}` : ""}`, { method: "GET" });
}

export function getFeedbackStats(): Promise<FeedbackStats> {
  return authFetch<FeedbackStats>("/feedback/stats", { method: "GET" });
}
