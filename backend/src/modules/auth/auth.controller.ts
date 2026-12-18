import type { CookieOptions, Request, Response } from "express";
import { env } from "../../config/env.js";
import { auditLog } from "../../lib/logger.js";
import { revokeToken } from "../../lib/token-revocation.js";
import { AppError } from "../../middleware/error.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import {
  deleteCurrentUser,
  getCurrentUser,
  login,
  register,
} from "./auth.service.js";

const authCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: 15 * 60 * 1000,
  path: "/api/v1",
};

export async function registerController(req: Request, res: Response) {
  const input = registerSchema.parse(req.body);
  const session = await register(input);
  res.cookie("accessToken", session.token, authCookieOptions);
  res.status(201).json(session);
}

export async function loginController(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);
  const session = await login(input);
  res.cookie("accessToken", session.token, authCookieOptions);
  res.json(session);
}

export async function logoutController(req: Request, res: Response) {
  if (req.auth?.jti) {
    await revokeToken(req.auth.jti, req.auth.exp);
  }
  if (req.auth?.userId) {
    auditLog("auth.logout", { userId: req.auth.userId });
  }
  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1",
  });
  res.status(204).end();
}

export async function meController(req: Request, res: Response) {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  res.json({ user: await getCurrentUser(req.auth.userId) });
}

export async function deleteMeController(req: Request, res: Response) {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  if (req.auth.jti) {
    await revokeToken(req.auth.jti, req.auth.exp);
  }
  await deleteCurrentUser(req.auth.userId);
  res.clearCookie("accessToken", {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/v1",
  });
  res.status(204).end();
}
