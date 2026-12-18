import { Router } from "express";
import { Role } from "@prisma/client";
import rateLimit from "express-rate-limit";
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
  joinGroupCartSchema,
  setGroupCartAddressSchema,
} from "./group-cart.schemas.js";
import {
  addGroupCartItemController,
  checkoutGroupCartController,
  createGroupCartController,
  deleteGroupCartItemController,
  getGroupCartController,
  joinGroupCartController,
  setGroupCartAddressController,
} from "./group-cart.controller.js";

export const groupCartRouter = Router();
const customer = [requireAuth, requireRole(Role.CUSTOMER)];

groupCartRouter.post(
  "/",
  ...customer,
  validateBody(createGroupCartSchema),
  createGroupCartController,
);
const joinRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => req.auth?.userId ?? req.ip ?? "unknown",
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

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
groupCartRouter.delete(
  "/:id/items/:itemId",
  ...customer,
  validateParams(groupCartItemIdSchema),
  deleteGroupCartItemController,
);
groupCartRouter.patch(
  "/:id",
  ...customer,
  validateParams(groupCartIdSchema),
  validateBody(setGroupCartAddressSchema),
  setGroupCartAddressController,
);
groupCartRouter.post(
  "/:id/checkout",
  ...customer,
  validateParams(groupCartIdSchema),
  validateBody(checkoutGroupCartSchema),
  checkoutGroupCartController,
);
