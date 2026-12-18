import type { Request, Response } from "express";
import { menuItemIdSchema } from "./partner-menu.schemas.js";
import {
  listPartnerMenuItems,
  setPartnerMenuItemImage,
} from "./partner-menu.service.js";

export async function listPartnerMenuItemsController(req: Request, res: Response) {
  res.json(await listPartnerMenuItems(req.auth!.userId));
}

export async function uploadPartnerMenuImageController(req: Request, res: Response) {
  const { id } = menuItemIdSchema.parse(req.params);
  res.json(
    await setPartnerMenuItemImage(
      req.auth!.userId,
      id,
      req.file?.buffer,
    ),
  );
}
