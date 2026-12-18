import { Router } from "express";
import { Role } from "@prisma/client";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import {
  validateBody,
  validateParams,
  validateQuery,
} from "../../middleware/validate.js";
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
  addScheduledMealController,
  cancelMealController,
  cancelQuoteController,
  createScheduleController,
  getScheduleController,
  partnerScheduleController,
  updatePrepStatusController,
  updateScheduledMealController,
} from "./scheduling.controller.js";

export const schedulingRouter = Router();

schedulingRouter.post(
  "/schedules",
  requireAuth,
  requireRole(Role.CUSTOMER),
  validateBody(createScheduleSchema),
  createScheduleController,
);
schedulingRouter.get(
  "/schedules/:id",
  requireAuth,
  requireRole(Role.CUSTOMER),
  validateParams(scheduleIdSchema),
  getScheduleController,
);
schedulingRouter.post(
  "/schedules/:id/meals",
  requireAuth,
  requireRole(Role.CUSTOMER),
  validateParams(scheduleIdSchema),
  validateBody(addScheduledMealSchema),
  addScheduledMealController,
);
schedulingRouter.patch(
  "/scheduled-meals/:id",
  requireAuth,
  requireRole(Role.CUSTOMER),
  validateParams(scheduledMealIdSchema),
  validateBody(updateScheduledMealSchema),
  updateScheduledMealController,
);
schedulingRouter.get(
  "/scheduled-meals/:id/cancel-quote",
  requireAuth,
  requireRole(Role.CUSTOMER),
  validateParams(scheduledMealIdSchema),
  cancelQuoteController,
);
schedulingRouter.post(
  "/scheduled-meals/:id/cancel",
  requireAuth,
  requireRole(Role.CUSTOMER),
  validateParams(scheduledMealIdSchema),
  cancelMealController,
);
schedulingRouter.get(
  "/partner/schedule",
  requireAuth,
  requireRole(Role.PARTNER),
  validateQuery(partnerScheduleQuerySchema),
  partnerScheduleController,
);
schedulingRouter.patch(
  "/partner/scheduled-meals/:id/prep",
  requireAuth,
  requireRole(Role.PARTNER),
  validateParams(scheduledMealIdSchema),
  validateBody(updatePrepStatusSchema),
  updatePrepStatusController,
);
