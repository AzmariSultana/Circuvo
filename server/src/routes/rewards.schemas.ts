import { z } from "zod";
import { PlatinumGift } from "@prisma/client";

export const claimPlatinumGiftSchema = z
  .object({
    gift: z.nativeEnum(PlatinumGift, { required_error: "gift is required" }),
  })
  .strict();
export type ClaimPlatinumGiftInput = z.infer<typeof claimPlatinumGiftSchema>;
