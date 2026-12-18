import { z } from "zod";
import { MealSlot, PrepStatus } from "@prisma/client";

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  });

export const scheduleIdSchema = z.object({
  id: z.string().min(1).max(64),
});

export const scheduledMealIdSchema = z.object({
  id: z.string().min(1).max(64),
});

export const createScheduleSchema = z.object({
  vendorId: z.string().min(1).max(64),
  addressId: z.string().min(1).max(64),
  title: z.string().trim().min(1).max(100),
});

export const addScheduledMealSchema = z.object({
  date: dateString,
  slot: z.enum([MealSlot.BREAKFAST, MealSlot.LUNCH, MealSlot.DINNER]),
  menuItemIds: z.array(z.string().min(1).max(64)).min(1).max(30),
});

export const updateScheduledMealSchema = z.object({
  menuItemIds: z.array(z.string().min(1).max(64)).min(1).max(30),
});

export const partnerScheduleQuerySchema = z
  .object({
    from: dateString,
    to: dateString,
  })
  .refine(({ from, to }) => from <= to, {
    message: "from must be on or before to",
    path: ["from"],
  })
  .refine(
    ({ from, to }) => {
      const diffMs =
        new Date(`${to}T00:00:00.000Z`).getTime() -
        new Date(`${from}T00:00:00.000Z`).getTime();
      return diffMs <= 90 * 86_400_000;
    },
    {
      message: "Date range cannot exceed 90 days.",
      path: ["to"],
    },
  );

export const updatePrepStatusSchema = z.object({
  prepStatus: z.enum([
    PrepStatus.NOT_STARTED,
    PrepStatus.STARTED,
    PrepStatus.READY,
  ]),
});
