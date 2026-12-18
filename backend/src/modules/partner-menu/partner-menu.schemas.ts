import { z } from "zod";
import { MealSlot } from "@prisma/client";

export const menuItemIdSchema = z.object({
  id: z.string().min(1).max(64),
});

export const createMenuItemSchema = z.object({
  name: z.string().trim().min(1).max(120),
  pricePaise: z.number().int().min(1).max(10_000_000),
  veg: z.boolean(),
  slot: z.enum([MealSlot.BREAKFAST, MealSlot.LUNCH, MealSlot.DINNER]).nullable().optional(),
  available: z.boolean().optional().default(true),
});
export const updateMenuItemSchema = createMenuItemSchema.partial().refine((value) => Object.keys(value).length > 0);
