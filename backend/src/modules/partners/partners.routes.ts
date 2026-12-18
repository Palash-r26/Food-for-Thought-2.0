import { Role } from "@prisma/client";
import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validateBody, validateParams } from "../../middleware/validate.js";
import {
  getPartnerVendorController,
  listPartnersForVerificationController,
  registerPartnerController,
  updatePartnerVerificationInfoController,
  verifyPartnerController,
} from "./partners.controller.js";
import {
  registerPartnerSchema,
  updatePartnerVerificationInfoSchema,
  verifyPartnerParamsSchema,
  verifyPartnerSchema,
} from "./partners.schemas.js";

export const partnerRouter = Router();
partnerRouter.use(requireAuth, requireRole(Role.PARTNER));
partnerRouter.get("/me", getPartnerVendorController);
partnerRouter.post("/register", validateBody(registerPartnerSchema), registerPartnerController);
partnerRouter.patch(
  "/me/verification",
  validateBody(updatePartnerVerificationInfoSchema),
  updatePartnerVerificationInfoController,
);

export const adminPartnerVerificationRouter = Router();
adminPartnerVerificationRouter.use(requireAuth, requireRole(Role.ADMIN));
adminPartnerVerificationRouter.get("/admin/partners", listPartnersForVerificationController);
adminPartnerVerificationRouter.post(
  "/admin/partners/:id/verify",
  validateParams(verifyPartnerParamsSchema),
  validateBody(verifyPartnerSchema),
  verifyPartnerController,
);
