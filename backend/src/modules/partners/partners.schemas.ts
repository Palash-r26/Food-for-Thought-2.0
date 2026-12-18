import { VendorType } from "@prisma/client";
import { z } from "zod";

export const registerPartnerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum([VendorType.MESS, VendorType.TIFFIN]),
  fssaiNo: z.string().trim().max(30).optional().or(z.literal("")),
});
