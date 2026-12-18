import type { Request, Response } from "express";
import { getPartnerVendor, registerPartner } from "./partners.service.js";

export async function getPartnerVendorController(req: Request, res: Response) {
  res.json(await getPartnerVendor(req.auth!.userId));
}

export async function registerPartnerController(req: Request, res: Response) {
  res.status(201).json(await registerPartner(req.auth!.userId, req.body));
}
