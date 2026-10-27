import { z } from "zod";
import { PlatinumGift } from "@prisma/client";

export const claimPlatinumGiftSchema = z
  .object({
    gift: z.nativeEnum(PlatinumGift, { error: (issue) => (issue.input === undefined ? "gift is required" : undefined) }),
  })
  .strict();
export type ClaimPlatinumGiftInput = z.infer<typeof claimPlatinumGiftSchema>;
