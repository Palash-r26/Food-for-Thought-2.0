import type { Request, Response } from "express";
import { createMenuItemSchema, menuItemIdSchema, updateMenuItemSchema } from "./partner-menu.schemas.js";
import {
  listPartnerMenuItems,
  createPartnerMenuItem,
  updatePartnerMenuItem,
  deletePartnerMenuItem,
  setPartnerMenuItemImage,
} from "./partner-menu.service.js";

export async function listPartnerMenuItemsController(req: Request, res: Response) {
  res.json(await listPartnerMenuItems(req.auth!.userId));
}

export async function createPartnerMenuItemController(req: Request, res: Response) {
  res.status(201).json(await createPartnerMenuItem(req.auth!.userId, createMenuItemSchema.parse(req.body)));
}
export async function updatePartnerMenuItemController(req: Request, res: Response) {
  const { id } = menuItemIdSchema.parse(req.params);
  res.json(await updatePartnerMenuItem(req.auth!.userId, id, updateMenuItemSchema.parse(req.body)));
}
export async function deletePartnerMenuItemController(req: Request, res: Response) {
  const { id } = menuItemIdSchema.parse(req.params);
  await deletePartnerMenuItem(req.auth!.userId, id);
  res.status(204).end();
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
