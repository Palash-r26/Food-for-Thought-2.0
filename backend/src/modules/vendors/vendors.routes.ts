import { Router } from "express";
import { validateParams, validateQuery } from "../../middleware/validate.js";
import {
  vendorIdSchema,
  vendorQuerySchema,
} from "./vendors.schemas.js";
import {
  listVendorsController,
  vendorMenuController,
} from "./vendors.controller.js";

export const vendorsRouter = Router();

vendorsRouter.get("/", validateQuery(vendorQuerySchema), listVendorsController);
vendorsRouter.get(
  "/:id/menu",
  validateParams(vendorIdSchema),
  vendorMenuController,
);
