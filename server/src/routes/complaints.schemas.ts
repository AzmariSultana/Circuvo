import { z } from "zod";

export const createComplaintSchema = z.object({
  requestId: z.string().trim().min(6, "Request ID is too short (must be at least 6 characters)").max(40),
  againstUserId: z.string().max(40).optional(),
  description: z.string().trim().min(10, "Description must be at least 10 characters long").max(1000),
});

export const updateComplaintStatusSchema = z.object({
  status: z.enum(["OPEN", "IN_REVIEW", "RESOLVED", "DISMISSED"]),
  resolutionNotes: z.string().trim().max(2000).optional(),
});

export const replyToComplaintSchema = z.object({
  reply: z.string().trim().min(5, "Response must be at least 5 characters long").max(1000),
});
