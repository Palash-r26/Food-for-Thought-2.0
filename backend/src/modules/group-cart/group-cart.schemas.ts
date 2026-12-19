import { z } from "zod";
import { SplitMode } from "@prisma/client";

export const groupCartIdSchema = z.object({
  id: z.string().min(1).max(64),
});

export const createGroupCartSchema = z.object({
  vendorId: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(80).optional(),
});

export const joinGroupCartSchema = z.object({
  code: z.string().trim().min(4).max(32).transform((code) => code.toUpperCase()),
});

export const addGroupCartItemSchema = z.object({
  menuItemId: z.string().min(1).max(64),
  qty: z.number().int().min(1).max(50),
  notes: z.string().trim().max(160).optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const updateGroupCartItemSchema = z.object({
  qty: z.number().int().min(1).max(50),
  notes: z.string().trim().max(160).optional(),
});

export const updateGroupCartSchema = z
  .object({
    addressId: z.string().min(1).max(64).optional(),
    name: z.string().trim().min(1).max(80).optional(),
    contactPhone: z.string().trim().min(7).max(20).optional(),
    status: z.enum(["OPEN", "LOCKED"]).optional(),
    splitMode: z.enum([SplitMode.BY_ITEMS, SplitMode.EQUAL]).optional(),
    tipPaise: z.number().int().min(0).max(500_000).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update.",
  });

export const checkoutGroupCartSchema = z.object({
  splitMode: z.enum([SplitMode.BY_ITEMS, SplitMode.EQUAL]),
});

export const payGroupCartSchema = z.object({
  coverPending: z.boolean().optional().default(false),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export const remindMemberSchema = z.object({
  targetUserId: z.string().min(1).max(64),
});

export const groupCartItemIdSchema = z.object({
  id: z.string().min(1).max(64),
  itemId: z.string().min(1).max(64),
});

export const groupCartMemberIdSchema = z.object({
  id: z.string().min(1).max(64),
  userId: z.string().min(1).max(64),
});
