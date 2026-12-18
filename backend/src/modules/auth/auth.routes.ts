import { Router } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { requireAuth } from "../../middleware/auth.js";
import { validateBody } from "../../middleware/validate.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import {
  deleteMeController,
  loginController,
  logoutController,
  meController,
  registerController,
} from "./auth.controller.js";

const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) =>
    `${ipKeyGenerator(req.ip ?? "127.0.0.1")}:${String(req.body?.email ?? "").trim().toLowerCase()}`,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

export const authRouter = Router();

authRouter.post("/register", validateBody(registerSchema), registerController);
authRouter.post("/login", loginRateLimit, validateBody(loginSchema), loginController);
authRouter.post("/logout", requireAuth, logoutController);
authRouter.get("/me", requireAuth, meController);
authRouter.delete("/me", requireAuth, deleteMeController);
