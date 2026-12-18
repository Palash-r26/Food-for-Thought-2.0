import { VendorType } from "@prisma/client";
import { z } from "zod";

export const registerPartnerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum([VendorType.MESS, VendorType.TIFFIN]),
  fssaiNo: z.string().trim().max(30).optional().or(z.literal("")),
  verificationDocumentRef: z.string().trim().max(500).optional().or(z.literal("")),
});

export const updatePartnerVerificationInfoSchema = z.object({
  fssaiNo: z.string().trim().max(30).optional().or(z.literal("")),
  verificationDocumentRef: z.string().trim().max(500).optional().or(z.literal("")),
}).refine(
  (value) => value.fssaiNo !== undefined || value.verificationDocumentRef !== undefined,
  "Provide an FSSAI number or verification document reference.",
);

export const verifyPartnerParamsSchema = z.object({
  id: z.string().min(1).max(64),
});

export const verifyPartnerSchema = z.object({
  businessChecked: z.boolean(),
  foodSafetyChecked: z.boolean(),
});
