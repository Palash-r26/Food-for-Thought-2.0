import type { Request, Response } from "express";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import { getCurrentUser, login, register } from "./auth.service.js";
import { AppError } from "../../middleware/error.js";

export async function registerController(req: Request, res: Response) {
  const input = registerSchema.parse(req.body);
  res.status(201).json(await register(input));
}

export async function loginController(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);
  res.json(await login(input));
}

export async function meController(req: Request, res: Response) {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  res.json({ user: await getCurrentUser(req.auth.userId) });
}
