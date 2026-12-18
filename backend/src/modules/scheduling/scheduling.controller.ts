import type { Request, Response } from "express";
import { AppError } from "../../middleware/error.js";
import {
  addScheduledMealSchema,
  createScheduleSchema,
  partnerScheduleQuerySchema,
  scheduleIdSchema,
  scheduledMealIdSchema,
  updatePrepStatusSchema,
  updateScheduledMealSchema,
} from "./scheduling.schemas.js";
import {
  addScheduledMeal,
  cancelScheduledMeal,
  createSchedule,
  getScheduledMealQuote,
  getSchedule,
  listPartnerSchedule,
  updatePartnerPrepStatus,
  updateScheduledMeal,
} from "./scheduling.service.js";

function currentUserId(req: Request) {
  if (!req.auth) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  return req.auth.userId;
}

export async function createScheduleController(req: Request, res: Response) {
  const input = createScheduleSchema.parse(req.body);
  res.status(201).json(await createSchedule(currentUserId(req), input));
}

export async function getScheduleController(req: Request, res: Response) {
  const { id } = scheduleIdSchema.parse(req.params);
  res.json(await getSchedule(id, currentUserId(req)));
}

export async function addScheduledMealController(req: Request, res: Response) {
  const { id } = scheduleIdSchema.parse(req.params);
  const input = addScheduledMealSchema.parse(req.body);
  res.status(201).json(await addScheduledMeal(id, currentUserId(req), input));
}

export async function updateScheduledMealController(req: Request, res: Response) {
  const { id } = scheduledMealIdSchema.parse(req.params);
  const { menuItemIds } = updateScheduledMealSchema.parse(req.body);
  res.json(await updateScheduledMeal(id, currentUserId(req), menuItemIds));
}

export async function cancelQuoteController(req: Request, res: Response) {
  const { id } = scheduledMealIdSchema.parse(req.params);
  res.json(await getScheduledMealQuote(id, currentUserId(req)));
}

export async function cancelMealController(req: Request, res: Response) {
  const { id } = scheduledMealIdSchema.parse(req.params);
  res.json(await cancelScheduledMeal(id, currentUserId(req)));
}

export async function partnerScheduleController(req: Request, res: Response) {
  const query = partnerScheduleQuerySchema.parse(req.query);
  res.json(await listPartnerSchedule(currentUserId(req), query.from, query.to));
}

export async function updatePrepStatusController(req: Request, res: Response) {
  const { id } = scheduledMealIdSchema.parse(req.params);
  const { prepStatus } = updatePrepStatusSchema.parse(req.body);
  res.json(await updatePartnerPrepStatus(currentUserId(req), id, prepStatus));
}
