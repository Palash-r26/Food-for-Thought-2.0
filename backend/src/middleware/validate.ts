import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { AppError } from "./error.js";

function rejectInvalid(
  result: ReturnType<z.ZodType["safeParse"]>,
  next: NextFunction,
) {
  if (!result.success) {
    next(
      new AppError(
        400,
        "VALIDATION_ERROR",
        "Invalid request.",
        result.error.issues,
      ),
    );
    return true;
  }
  return false;
}

export function validateBody<T extends z.ZodType>(
  schema: T,
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (rejectInvalid(result, next)) return;
    req.body = result.data;
    next();
  };
}

export function validateQuery<T extends z.ZodType>(
  schema: T,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (rejectInvalid(result, next)) return;
    res.locals.validatedQuery = result.data;
    next();
  };
}

export function validateParams<T extends z.ZodType>(
  schema: T,
): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.params);
    if (rejectInvalid(result, next)) return;
    next();
  };
}
