import type { Request, RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { env } from "../config/env.js";
import { auditLog } from "../lib/logger.js";
import { isTokenRevoked } from "../lib/token-revocation.js";
import { AppError } from "./error.js";

const roles = new Set<string>(Object.values(Role));

function extractCookieToken(req: Request): string | null {
  const cookieHeader = req.header("cookie");
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === "accessToken") {
      const value = rest.join("=");
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const authorization = req.header("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1] ?? extractCookieToken(req);

  if (!token) {
    next(new AppError(401, "UNAUTHENTICATED", "Authentication is required."));
    return;
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (
      typeof payload === "string" ||
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string" ||
      !roles.has(payload.role)
    ) {
      throw new Error("Invalid token claims.");
    }
    if (typeof payload.jti === "string" && (await isTokenRevoked(payload.jti))) {
      throw new Error("Token has been revoked.");
    }
    req.auth = {
      userId: payload.sub,
      role: payload.role as Role,
      jti: typeof payload.jti === "string" ? payload.jti : undefined,
      exp: typeof payload.exp === "number" ? payload.exp : undefined,
    };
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
      auditLog("authz.forbidden", {
        userId: req.auth.userId,
        role: req.auth.role,
        path: req.originalUrl,
        ip: req.ip,
      });
      next(new AppError(403, "FORBIDDEN", "You do not have permission to do this."));
      return;
    }
    next();
  };
}
