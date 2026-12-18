import type { Request, Response } from "express";
import {
  getPartnerVendor,
  listPartnersForVerification,
  registerPartner,
  updatePartnerVerificationInfo,
  verifyPartner,
} from "./partners.service.js";
import {
  updatePartnerVerificationInfoSchema,
  verifyPartnerParamsSchema,
  verifyPartnerSchema,
} from "./partners.schemas.js";

export async function getPartnerVendorController(req: Request, res: Response) {
  res.json(await getPartnerVendor(req.auth!.userId));
}

export async function registerPartnerController(req: Request, res: Response) {
  res.status(201).json(await registerPartner(req.auth!.userId, req.body));
}

export async function updatePartnerVerificationInfoController(req: Request, res: Response) {
  const input = updatePartnerVerificationInfoSchema.parse(req.body);
  res.json(await updatePartnerVerificationInfo(req.auth!.userId, input));
}

export async function listPartnersForVerificationController(_req: Request, res: Response) {
  res.json(await listPartnersForVerification());
}

export async function verifyPartnerController(req: Request, res: Response) {
  const { id } = verifyPartnerParamsSchema.parse(req.params);
  const review = verifyPartnerSchema.parse(req.body);
  res.json(await verifyPartner(req.auth!.userId, id, review));
}
