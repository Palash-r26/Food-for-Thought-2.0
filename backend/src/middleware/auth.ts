import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { env } from "../config/env.js";
import { AppError } from "./error.js";

const roles = new Set<string>(Object.values(Role));

export const requireAuth: RequestHandler = (req, _res, next) => {
  const authorization = req.header("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
    return;
  }

  try {
    const payload = jwt.verify(match[1], env.JWT_SECRET);
    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string" ||
      !roles.has(payload.role)
    ) {
      throw new Error("Invalid token claims.");
    }
    req.auth = { userId: payload.sub, role: payload.role as Role };
    next();
  } catch {
    next(new AppError(401, "UNAUTHENTICATED", "Authentication is invalid or expired."));
  }
};

export function requireRole(...allowedRoles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(new AppError(403, "FORBIDDEN", "You do not have permission to do this."));
      return;
    }
    next();
  };
}
