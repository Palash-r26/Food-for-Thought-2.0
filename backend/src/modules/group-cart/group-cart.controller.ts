import type { Request, Response } from "express";
import { AppError } from "../../middleware/error.js";
import {
  addGroupCartItemSchema,
  checkoutGroupCartSchema,
  createGroupCartSchema,
  groupCartIdSchema,
  groupCartItemIdSchema,
  groupCartMemberIdSchema,
  joinGroupCartSchema,
  payGroupCartSchema,
  remindMemberSchema,
  updateGroupCartItemSchema,
  updateGroupCartSchema,
} from "./group-cart.schemas.js";
import {
  addGroupCartItem,
  cancelGroupCartOrder,
  checkoutGroupCart,
  createGroupCart,
  deleteGroupCartItem,
  getGroupCart,
  joinGroupCart,
  payGroupCartShare,
  remindGroupCartMember,
  removeGroupCartMember,
  updateGroupCart,
  updateGroupCartItem,
} from "./group-cart.service.js";

function currentUserId(req: Request) {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  return req.auth.userId;
}

export async function createGroupCartController(req: Request, res: Response) {
  const input = createGroupCartSchema.parse(req.body);
  res.status(201).json(await createGroupCart(currentUserId(req), input.vendorId, input.name));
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
  res.status(201).json(
    await addGroupCartItem(
      id,
      currentUserId(req),
      input.menuItemId,
      input.qty,
      input.notes,
      input.idempotencyKey,
    ),
  );
}

export async function updateGroupCartItemController(req: Request, res: Response) {
  const { id, itemId } = groupCartItemIdSchema.parse(req.params);
  const input = updateGroupCartItemSchema.parse(req.body);
  res.json(await updateGroupCartItem(id, itemId, currentUserId(req), input));
}

export async function deleteGroupCartItemController(req: Request, res: Response) {
  const { id, itemId } = groupCartItemIdSchema.parse(req.params);
  await deleteGroupCartItem(id, itemId, currentUserId(req));
  res.status(204).end();
}

export async function removeGroupCartMemberController(req: Request, res: Response) {
  const { id, userId } = groupCartMemberIdSchema.parse(req.params);
  await removeGroupCartMember(id, userId, currentUserId(req));
  res.status(204).end();
}

export async function updateGroupCartController(req: Request, res: Response) {
  const { id } = groupCartIdSchema.parse(req.params);
  const input = updateGroupCartSchema.parse(req.body);
  await updateGroupCart(id, currentUserId(req), input);
  res.status(204).end();
}

export async function checkoutGroupCartController(req: Request, res: Response) {
  const { id } = groupCartIdSchema.parse(req.params);
  const input = checkoutGroupCartSchema.parse(req.body);
  res.status(201).json(await checkoutGroupCart(id, currentUserId(req), input.splitMode));
}

export async function payGroupCartController(req: Request, res: Response) {
  const { id } = groupCartIdSchema.parse(req.params);
  const input = payGroupCartSchema.parse(req.body ?? {});
  res.json(await payGroupCartShare(id, currentUserId(req), input));
}

export async function remindGroupCartMemberController(req: Request, res: Response) {
  const { id } = groupCartIdSchema.parse(req.params);
  const input = remindMemberSchema.parse(req.body);
  res.json(await remindGroupCartMember(id, currentUserId(req), input.targetUserId));
}

export async function cancelGroupCartController(req: Request, res: Response) {
  const { id } = groupCartIdSchema.parse(req.params);
  res.json(await cancelGroupCartOrder(id, currentUserId(req)));
}
