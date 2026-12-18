import { z } from "zod";
import { VendorType } from "@prisma/client";

export const vendorQuerySchema = z.object({
  type: z.enum([
    VendorType.RESTAURANT,
    VendorType.MESS,
    VendorType.TIFFIN,
  ]).optional(),
  q: z.string().trim().max(100).optional(),
  verified: z.enum(["true", "false"]).optional(),
});

export const vendorIdSchema = z.object({
  id: z.string().min(1).max(64),
});
