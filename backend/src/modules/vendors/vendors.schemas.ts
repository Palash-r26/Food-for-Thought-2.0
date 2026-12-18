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
  veg: z.enum(["true", "false"]).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).max(10_000).optional().default(0),
});

export const vendorIdSchema = z.object({
  id: z.string().min(1).max(64),
});
