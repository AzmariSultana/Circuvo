import { z } from "zod";

export const createFeedbackSchema = z.object({
  willUse: z.enum(["YES", "NO", "MAYBE"]),
  helpInRealLife: z.number().int().min(1).max(5),
  positiveImpact: z.number().int().min(1).max(5),
  suggestions: z.string().optional(),
  dislikes: z.string().optional(),
  rating: z.number().int().min(1).max(5),
});

export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;
