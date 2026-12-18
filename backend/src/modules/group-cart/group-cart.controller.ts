import type { Request, Response } from "express";
import { AppError } from "../../middleware/error.js";
import {
  addGroupCartItemSchema,
  checkoutGroupCartSchema,
  createGroupCartSchema,
  groupCartIdSchema,
  groupCartItemIdSchema,
  joinGroupCartSchema,
  setGroupCartAddressSchema,
} from "./group-cart.schemas.js";
import {
  addGroupCartItem,
  checkoutGroupCart,
  createGroupCart,
  deleteGroupCartItem,
  getGroupCart,
  joinGroupCart,
  setGroupCartAddress,
} from "./group-cart.service.js";

function currentUserId(req: Request) {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  return req.auth.userId;
}

export async function createGroupCartController(req: Request, res: Response) {
  const input = createGroupCartSchema.parse(req.body);
  res.status(201).json(await createGroupCart(currentUserId(req), input.vendorId));
}

export async function joinGroupCartController(req: Request, res: Response) {
  const input = joinGroupCartSchema.parse(req.body);
  res.status(200).json(await joinGroupCart(currentUserId(req), input.code));
}

export async function getGroupCartController(req: Request, res: Response) {
  const { id } = groupCartIdSchema.parse(req.params);
  res.json(await getGroupCart(id, currentUserId(req)));
}

export async function addGroupCartItemController(req: Request, res: Response) {
  const { id } = groupCartIdSchema.parse(req.params);
  const input = addGroupCartItemSchema.parse(req.body);
  res.status(
    201,
  ).json(await addGroupCartItem(id, currentUserId(req), input.menuItemId, input.qty));
}

export async function deleteGroupCartItemController(req: Request, res: Response) {
  const { id, itemId } = groupCartItemIdSchema.parse(req.params);
  await deleteGroupCartItem(id, itemId, currentUserId(req));
  res.status(204).end();
}

export async function setGroupCartAddressController(req: Request, res: Response) {
  const { id } = groupCartIdSchema.parse(req.params);
  const input = setGroupCartAddressSchema.parse(req.body);
  await setGroupCartAddress(id, currentUserId(req), input.addressId);
  res.status(204).end();
}

export async function checkoutGroupCartController(req: Request, res: Response) {
  const { id } = groupCartIdSchema.parse(req.params);
  const input = checkoutGroupCartSchema.parse(req.body);
  res.status(201).json(await checkoutGroupCart(id, currentUserId(req), input.splitMode));
}
