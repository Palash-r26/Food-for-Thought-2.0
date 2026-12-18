import { Role } from "@prisma/client";
import { Router } from "express";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { getPartnerVendorController, registerPartnerController } from "./partners.controller.js";
import { registerPartnerSchema } from "./partners.schemas.js";

export const partnerRouter = Router();
partnerRouter.use(requireAuth, requireRole(Role.PARTNER));
partnerRouter.get("/me", getPartnerVendorController);
partnerRouter.post("/register", validateBody(registerPartnerSchema), registerPartnerController);
