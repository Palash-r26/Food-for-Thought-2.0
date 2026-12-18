import { z } from "zod";
import { SplitMode } from "@prisma/client";

export const groupCartIdSchema = z.object({
  id: z.string().min(1).max(64),
});

export const createGroupCartSchema = z.object({
  vendorId: z.string().min(1).max(64),
});

export const joinGroupCartSchema = z.object({
  code: z.string().trim().min(4).max(32).transform((code) => code.toUpperCase()),
});

export const addGroupCartItemSchema = z.object({
  menuItemId: z.string().min(1).max(64),
  qty: z.number().int().min(1).max(50),
});

export const setGroupCartAddressSchema = z.object({
  addressId: z.string().min(1).max(64),
});

export const checkoutGroupCartSchema = z.object({
  splitMode: z.enum([SplitMode.BY_ITEMS, SplitMode.EQUAL]),
});

export const groupCartItemIdSchema = z.object({
  id: z.string().min(1).max(64),
  itemId: z.string().min(1).max(64),
});
