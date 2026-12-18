import { Router } from "express";
import { Role } from "@prisma/client";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import {
  validateBody,
  validateParams,
} from "../../middleware/validate.js";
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
  addGroupCartItemController,
  cancelGroupCartController,
  checkoutGroupCartController,
  createGroupCartController,
  deleteGroupCartItemController,
  getGroupCartController,
  joinGroupCartController,
  payGroupCartController,
  remindGroupCartMemberController,
  removeGroupCartMemberController,
  updateGroupCartController,
  updateGroupCartItemController,
} from "./group-cart.controller.js";

export const groupCartRouter = Router();
const customer = [requireAuth, requireRole(Role.CUSTOMER)];

const joinRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => req.auth?.userId ?? ipKeyGenerator(req.ip ?? "127.0.0.1"),
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

groupCartRouter.post(
  "/",
  ...customer,
  validateBody(createGroupCartSchema),
  createGroupCartController,
);
groupCartRouter.post(
  "/join",
  ...customer,
  joinRateLimit,
  validateBody(joinGroupCartSchema),
  joinGroupCartController,
);
groupCartRouter.get(
  "/:id",
  ...customer,
  validateParams(groupCartIdSchema),
  getGroupCartController,
);
groupCartRouter.post(
  "/:id/items",
  ...customer,
  validateParams(groupCartIdSchema),
  validateBody(addGroupCartItemSchema),
  addGroupCartItemController,
);
groupCartRouter.patch(
  "/:id/items/:itemId",
  ...customer,
  validateParams(groupCartItemIdSchema),
  validateBody(updateGroupCartItemSchema),
  updateGroupCartItemController,
);
groupCartRouter.delete(
  "/:id/items/:itemId",
  ...customer,
  validateParams(groupCartItemIdSchema),
  deleteGroupCartItemController,
);
groupCartRouter.delete(
  "/:id/members/:userId",
  ...customer,
  validateParams(groupCartMemberIdSchema),
  removeGroupCartMemberController,
);
groupCartRouter.patch(
  "/:id",
  ...customer,
  validateParams(groupCartIdSchema),
  validateBody(updateGroupCartSchema),
  updateGroupCartController,
);
groupCartRouter.post(
  "/:id/checkout",
  ...customer,
  validateParams(groupCartIdSchema),
  validateBody(checkoutGroupCartSchema),
  checkoutGroupCartController,
);
groupCartRouter.post(
  "/:id/pay",
  ...customer,
  validateParams(groupCartIdSchema),
  validateBody(payGroupCartSchema),
  payGroupCartController,
);
groupCartRouter.post(
  "/:id/remind",
  ...customer,
  validateParams(groupCartIdSchema),
  validateBody(remindMemberSchema),
  remindGroupCartMemberController,
);
groupCartRouter.post(
  "/:id/cancel",
  ...customer,
  validateParams(groupCartIdSchema),
  cancelGroupCartController,
);
