import type { Request, Response } from "express";
import { vendorIdSchema, vendorQuerySchema } from "./vendors.schemas.js";
import { getVendorMenu, listVendors } from "./vendors.service.js";

export async function listVendorsController(req: Request, res: Response) {
  res.json(await listVendors(vendorQuerySchema.parse(req.query)));
}

export async function vendorMenuController(req: Request, res: Response) {
  const { id } = vendorIdSchema.parse(req.params);
  res.json(await getVendorMenu(id));
}
